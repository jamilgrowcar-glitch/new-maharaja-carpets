"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { slugify, SLUG_PATTERN } from "@/lib/slug";
import { rupeesToPaise } from "@/lib/money";
import { Prisma } from "@/generated/prisma/client";

export type ServiceFormState = { message: string; ok?: boolean; fieldErrors?: Record<string, string> } | null;

const checkbox = z.preprocess((v) => v === "on" || v === "1", z.boolean());
const slugField = z.string().trim().max(100).refine((s) => s === "" || SLUG_PATTERN.test(s), "Use lowercase letters, numbers and single dashes");
const errs = (e: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
};
const dup = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

function refresh() {
  // Service names appear in the header menu, service pages and booking forms.
  revalidatePath("/", "layout");
}

/* ---------------- Service categories ---------------- */

const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(100),
  slug: slugField,
  division: z.enum(["flooring", "installation", "furniture", "cleaning"], { message: "Choose a group" }),
  summary: z.string().trim().max(300),
  description: z.string().trim().max(5000),
  sortOrder: z.coerce.number().int().min(-10000).max(10000),
  isActive: checkbox,
  seoTitle: z.string().trim().max(70),
  seoDescription: z.string().trim().max(170),
});

export async function saveServiceCategoryAction(_p: ServiceFormState, fd: FormData): Promise<ServiceFormState> {
  const staff = await requireStaff("services.edit");
  const id = Number(fd.get("id")) || null;
  const parsed = categorySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: errs(parsed.error) };
  const d = parsed.data;
  const data = {
    name: d.name, division: d.division, summary: d.summary, description: d.description, sortOrder: d.sortOrder, isActive: d.isActive,
    seoTitle: d.seoTitle || null, seoDescription: d.seoDescription || null,
  };
  let saved;
  try {
    // The web address is fixed once created: links, booking forms and their questions depend on it.
    saved = id ? await db.serviceCategory.update({ where: { id }, data }) : await db.serviceCategory.create({ data: { ...data, slug: d.slug || slugify(d.name) } });
  } catch (e) {
    if (dup(e)) return { message: "Another service category already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "ServiceCategory", saved.id, `${id ? "Updated" : "Created"} service category “${saved.name}”`);
  refresh();
  if (!id) redirect(`/admin/services/categories/${saved.id}?created=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteServiceCategoryAction(_p: ServiceFormState, fd: FormData): Promise<ServiceFormState> {
  const staff = await requireStaff("services.edit");
  const id = Number(fd.get("id"));
  const sc = await db.serviceCategory.findUnique({ where: { id }, include: { _count: { select: { services: true } } } });
  if (!sc) return { message: "Not found." };
  if (sc._count.services > 0) return { message: `It still has ${sc._count.services} services. Move or delete them first, or untick “Show on website” to hide it.` };
  await db.serviceCategory.delete({ where: { id } });
  await logActivity(staff.id, "delete", "ServiceCategory", id, `Deleted service category “${sc.name}”`);
  refresh();
  redirect("/admin/services?deleted=1");
}

/* ---------------- Services ---------------- */

const serviceSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(120),
  slug: slugField,
  categoryId: z.coerce.number().int().positive("Choose a category"),
  summary: z.string().trim().max(300),
  bookingMode: z.enum(["book", "quote"]),
  startingPrice: z.string().trim().max(12),
  sortOrder: z.coerce.number().int().min(-10000).max(10000),
  isActive: checkbox,
});

export async function saveServiceAction(_p: ServiceFormState, fd: FormData): Promise<ServiceFormState> {
  const staff = await requireStaff("services.edit");
  const id = Number(fd.get("id")) || null;
  const parsed = serviceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: errs(parsed.error) };
  const d = parsed.data;
  let price: number | null = null;
  if (d.startingPrice) {
    price = rupeesToPaise(d.startingPrice);
    if (price == null || price <= 0 || price > 100_000_000) return { message: "Please correct the highlighted fields.", fieldErrors: { startingPrice: "Enter an amount in rupees, or leave empty" } };
  }
  if (!(await db.serviceCategory.findUnique({ where: { id: d.categoryId } }))) return { message: "Choose a category.", fieldErrors: { categoryId: "Required" } };
  const data = { name: d.name, categoryId: d.categoryId, summary: d.summary, bookingMode: d.bookingMode, startingPricePaise: price, sortOrder: d.sortOrder, isActive: d.isActive };
  let saved;
  try {
    saved = id ? await db.service.update({ where: { id }, data }) : await db.service.create({ data: { ...data, slug: d.slug || slugify(d.name) } });
  } catch (e) {
    if (dup(e)) return { message: "Another service already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "Service", saved.id, `${id ? "Updated" : "Created"} service “${saved.name}”`);
  refresh();
  if (!id) redirect(`/admin/services/${saved.id}?created=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteServiceAction(_p: ServiceFormState, fd: FormData): Promise<ServiceFormState> {
  const staff = await requireStaff("services.edit");
  const id = Number(fd.get("id"));
  const s = await db.service.findUnique({ where: { id }, include: { _count: { select: { bookings: true } } } });
  if (!s) return { message: "Not found." };
  // Bookings keep a link to their service, so a booked service is only hidden.
  if (s._count.bookings > 0) return { message: `It has ${s._count.bookings} bookings, so it can't be deleted. Untick “Show on website” to stop new bookings.` };
  await db.service.delete({ where: { id } });
  await logActivity(staff.id, "delete", "Service", id, `Deleted service “${s.name}”`);
  refresh();
  redirect("/admin/services?deleted=1");
}
