"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { CONTENT_GROUPS, SEO_PAGES } from "@/lib/content-defs";
import { slugify, SLUG_PATTERN } from "@/lib/slug";
import { UploadError } from "@/lib/uploads";
import { deleteSiteImage, saveSiteImage } from "@/lib/site-images";
import { Prisma } from "@/generated/prisma/client";

export type ContentState = { message: string; ok?: boolean; fieldErrors?: Record<string, string> } | null;

const BAD = "Please correct the highlighted fields.";
const checkbox = z.preprocess((v) => v === "on" || v === "1", z.boolean());
const order = z.coerce.number().int().min(-10000).max(10000);
const errs = (e: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
};
const refresh = () => revalidatePath("/", "layout");
const read = (fd: FormData, k: string) => String(fd.get(k) ?? "").replace(/\r\n?/g, "\n").trim();

/** Saves a set of texts. An empty box, or the standard text, removes the stored copy. Returns the keys that changed. */
async function saveTexts(entries: { key: string; value: string; standard: string }[], userId: number) {
  const before = new Map((await db.siteContent.findMany({ where: { key: { in: entries.map((e) => e.key) } } })).map((r) => [r.key, r.value]));
  const changed: string[] = [];
  const ops = [];
  for (const { key, value, standard } of entries) {
    const next = value === standard ? "" : value;
    if ((before.get(key) ?? "") === next) continue;
    changed.push(key);
    ops.push(next ? db.siteContent.upsert({ where: { key }, update: { value: next, updatedById: userId }, create: { key, value: next, updatedById: userId } }) : db.siteContent.deleteMany({ where: { key } }));
  }
  if (ops.length) await db.$transaction(ops);
  return changed;
}

/* ---------------- Page texts ---------------- */

export async function saveContentAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const group = CONTENT_GROUPS.find((g) => g.id === fd.get("group"));
  if (!group) return { message: "Unknown page." };
  const errors: Record<string, string> = {};
  const entries = [];
  for (const f of group.sections.flatMap((s) => s.fields)) {
    if (!fd.has(f.key)) continue;
    const value = read(fd, f.key);
    if (value.length > f.max) errors[f.key] = `Keep this under ${f.max} characters (now ${value.length})`;
    if (!f.long && value.includes("\n")) errors[f.key] = "One line only";
    entries.push({ key: f.key, value, standard: f.default });
  }
  if (Object.keys(errors).length) return { message: BAD, fieldErrors: errors };
  const changed = await saveTexts(entries, staff.id);
  if (!changed.length) return { ok: true, message: "Nothing had changed." };
  await logActivity(staff.id, "update", "Content", group.id, `Edited ${group.label}: ${changed.join(", ")}`);
  refresh();
  return { ok: true, message: `Saved. ${changed.length} ${changed.length === 1 ? "text" : "texts"} changed on the website.` };
}

/* ---------------- SEO ---------------- */

export async function saveSeoPagesAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("seo.edit");
  const errors: Record<string, string> = {};
  const entries = [];
  for (const id of Object.keys(SEO_PAGES)) {
    for (const [part, max] of [["title", 70], ["description", 170]] as const) {
      const key = `seo.${id}.${part}`;
      const value = read(fd, key).replace(/\s+/g, " ");
      if (value.length > max) errors[key] = `Keep this under ${max} characters`;
      entries.push({ key, value, standard: "" });
    }
  }
  if (Object.keys(errors).length) return { message: BAD, fieldErrors: errors };
  const changed = await saveTexts(entries, staff.id);
  if (!changed.length) return { ok: true, message: "Nothing had changed." };
  await logActivity(staff.id, "update", "SEO", "pages", `Edited search texts: ${changed.join(", ")}`);
  refresh();
  return { ok: true, message: "Saved. Search engines pick up changes when they next visit, which can take days or weeks." };
}

export async function saveSeoSettingsAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("seo.edit");
  const defaultMetaDescription = read(fd, "defaultMetaDescription").replace(/\s+/g, " ");
  // People often paste the whole tag, so take the code out of it.
  const raw = read(fd, "googleVerification");
  const googleVerification = /content="([^"]+)"/.exec(raw)?.[1] ?? raw;
  const errors: Record<string, string> = {};
  if (defaultMetaDescription.length > 170) errors.defaultMetaDescription = "Keep this under 170 characters";
  if (googleVerification && !/^[A-Za-z0-9_-]{10,100}$/.test(googleVerification)) errors.googleVerification = "Paste the code from Google Search Console (HTML tag method)";
  if (Object.keys(errors).length) return { message: BAD, fieldErrors: errors };
  const data = { defaultMetaDescription, googleVerification, allowIndexing: fd.get("allowIndexing") === "on" };
  await db.siteSetting.upsert({ where: { id: 1 }, update: data, create: { id: 1, brandName: "NEW MAHARAJA CARPETS", ...data } });
  await logActivity(staff.id, "update", "SEO", "settings", `Updated search engine settings (${data.allowIndexing ? "site can be listed" : "site asks not to be listed"})`);
  refresh();
  return { ok: true, message: "Search engine settings saved." };
}

/* ---------------- Questions ---------------- */

const faqSchema = z.object({
  question: z.string().trim().min(5, "Enter the question").max(200),
  answer: z.string().trim().min(5, "Enter the answer").max(2000),
  topic: z.enum(["home", "services", "contact"]),
  sortOrder: order,
  isActive: checkbox,
});

export async function saveFaqAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const id = Number(fd.get("id")) || null;
  const p = faqSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { message: BAD, fieldErrors: errs(p.error) };
  if (id && !(await db.faq.findUnique({ where: { id } }))) return { message: "This question no longer exists." };
  const f = id ? await db.faq.update({ where: { id }, data: p.data }) : await db.faq.create({ data: p.data });
  await logActivity(staff.id, id ? "update" : "create", "Faq", f.id, `${id ? "Updated" : "Added"} question “${f.question}”`);
  refresh();
  return { ok: true, message: id ? "Saved." : "Question added." };
}

export async function deleteFaqAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const f = await db.faq.findUnique({ where: { id: Number(fd.get("id")) || 0 } });
  if (!f) return { message: "Already deleted." };
  await db.faq.delete({ where: { id: f.id } });
  await logActivity(staff.id, "delete", "Faq", f.id, `Deleted question “${f.question}”`);
  refresh();
  return { ok: true, message: "Deleted." };
}

/* ---------------- Announcements ---------------- */

const announcementSchema = z.object({
  message: z.string().trim().min(3, "Enter the message").max(140, "Keep it under 140 characters"),
  // Only links inside this site or to a secure website; anything else (e.g. javascript:) is refused.
  linkUrl: z.string().trim().max(300).refine((s) => s === "" || /^\/(?![/\\])/.test(s) || /^https:\/\/[^\s]+$/.test(s), "Use a page on this site (/shop) or a full https:// address"),
  sortOrder: order,
  isActive: checkbox,
});

export async function saveAnnouncementAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const id = Number(fd.get("id")) || null;
  const p = announcementSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { message: BAD, fieldErrors: errs(p.error) };
  if (id && !(await db.announcement.findUnique({ where: { id } }))) return { message: "This announcement no longer exists." };
  const data = { ...p.data, linkUrl: p.data.linkUrl || null };
  const a = id ? await db.announcement.update({ where: { id }, data }) : await db.announcement.create({ data });
  await logActivity(staff.id, id ? "update" : "create", "Announcement", a.id, `${id ? "Updated" : "Added"} announcement “${a.message}”${a.isActive ? "" : " (hidden)"}`);
  refresh();
  return { ok: true, message: id ? "Saved." : "Announcement added." };
}

export async function deleteAnnouncementAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const a = await db.announcement.findUnique({ where: { id: Number(fd.get("id")) || 0 } });
  if (!a) return { message: "Already deleted." };
  await db.announcement.delete({ where: { id: a.id } });
  await logActivity(staff.id, "delete", "Announcement", a.id, `Deleted announcement “${a.message}”`);
  refresh();
  return { ok: true, message: "Deleted." };
}

/* ---------------- Projects ---------------- */

const projectSchema = z.object({
  title: z.string().trim().min(3, "Enter a title").max(120),
  slug: z.string().trim().max(100).refine((s) => s === "" || SLUG_PATTERN.test(s), "Use lowercase letters, numbers and single dashes"),
  category: z.string().trim().max(60),
  location: z.string().trim().max(80),
  completedOn: z.string().trim().refine((s) => s === "" || /^\d{4}-(0[1-9]|1[0-2])$/.test(s), "Use year and month, e.g. 2026-11"),
  summary: z.string().trim().max(300),
  description: z.string().trim().max(6000),
  sortOrder: order,
  isPublished: checkbox,
});

export async function saveProjectAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const id = Number(fd.get("id")) || null;
  const p = projectSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { message: BAD, fieldErrors: errs(p.error) };
  const data = { ...p.data, slug: p.data.slug || slugify(p.data.title) };
  if (!data.slug) return { message: BAD, fieldErrors: { slug: "Enter a web address" } };
  if (data.isPublished && (!id || (await db.projectImage.count({ where: { projectId: id } })) === 0)) {
    return { message: "Add at least one photo before publishing. Save it unpublished first, then add photos.", fieldErrors: {} };
  }
  let saved;
  try {
    saved = id ? await db.project.update({ where: { id }, data }) : await db.project.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { message: "Another project already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "Project", saved.id, `${id ? "Updated" : "Created"} project “${saved.title}”${saved.isPublished ? " (published)" : ""}`);
  refresh();
  if (!id) redirect(`/admin/content/projects/${saved.id}?created=1`);
  return { ok: true, message: "Saved." };
}

const KINDS = ["photo", "before", "after"];

export async function addProjectPhotosAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const project = await db.project.findUnique({ where: { id: Number(fd.get("projectId")) || 0 }, include: { images: true } });
  if (!project) return { message: "Project not found." };
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const kind = KINDS.includes(String(fd.get("kind"))) ? String(fd.get("kind")) : "photo";
  const alt = read(fd, "alt").slice(0, 200);
  if (files.length === 0) return { message: "Choose at least one photo." };
  if (files.length > 3) return { message: "Add up to 3 photos at a time." };
  if (project.images.length + files.length > 24) return { message: "A project can have up to 24 photos." };
  if (fd.get("permission") !== "on") return { message: "Please confirm you may publish these photos.", fieldErrors: { permission: "Required" } };
  const urls: string[] = [];
  try {
    for (const f of files) urls.push(await saveSiteImage(f, "projects"));
  } catch (e) {
    await Promise.all(urls.map(deleteSiteImage));
    if (e instanceof UploadError) return { message: e.message };
    throw e;
  }
  const last = Math.max(0, ...project.images.map((i) => i.sortOrder));
  await db.projectImage.createMany({ data: urls.map((url, i) => ({ projectId: project.id, url, alt: alt || project.title, kind, sortOrder: last + i + 1 })) });
  await logActivity(staff.id, "update", "Project", project.id, `Added ${urls.length} photo(s) to project “${project.title}”`);
  refresh();
  return { ok: true, message: `${urls.length} ${urls.length === 1 ? "photo" : "photos"} added.` };
}

export async function updateProjectPhotoAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const img = await db.projectImage.findUnique({ where: { id: Number(fd.get("id")) || 0 }, include: { project: { include: { images: true } } } });
  if (!img) return { message: "Photo not found." };
  if (fd.get("intent") === "delete") {
    if (img.project.isPublished && img.project.images.length === 1) return { message: "A published project needs a photo. Add another or unpublish the project first." };
    await db.projectImage.delete({ where: { id: img.id } });
    await deleteSiteImage(img.url);
    await logActivity(staff.id, "update", "Project", img.projectId, `Removed a photo from project “${img.project.title}”`);
    refresh();
    return { ok: true, message: "Photo removed." };
  }
  const sortOrder = Number(fd.get("sortOrder"));
  if (!Number.isInteger(sortOrder) || Math.abs(sortOrder) > 10000) return { message: "Enter a whole number for the order." };
  await db.projectImage.update({ where: { id: img.id }, data: { alt: read(fd, "alt").slice(0, 200), kind: KINDS.includes(String(fd.get("kind"))) ? String(fd.get("kind")) : "photo", sortOrder } });
  await logActivity(staff.id, "update", "Project", img.projectId, `Edited a photo of project “${img.project.title}”`);
  refresh();
  return { ok: true, message: "Saved." };
}

export async function deleteProjectAction(_p: ContentState, fd: FormData): Promise<ContentState> {
  const staff = await requireStaff("content.edit");
  const p = await db.project.findUnique({ where: { id: Number(fd.get("id")) || 0 }, include: { images: true } });
  if (!p) return { message: "Already deleted." };
  await db.project.delete({ where: { id: p.id } });
  await Promise.all(p.images.map((i) => deleteSiteImage(i.url)));
  await logActivity(staff.id, "delete", "Project", p.id, `Deleted project “${p.title}” and ${p.images.length} photos`);
  refresh();
  redirect("/admin/content/projects?deleted=1");
}
