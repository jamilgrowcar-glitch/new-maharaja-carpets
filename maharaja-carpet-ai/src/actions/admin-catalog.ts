"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { slugify, SLUG_PATTERN } from "@/lib/slug";
import { Prisma } from "@/generated/prisma/client";

export type FormState = { message: string; ok?: boolean; fieldErrors?: Record<string, string> } | null;

const checkbox = z.preprocess((v) => v === "on" || v === "1", z.boolean());
const slugField = z.string().trim().max(120).refine((s) => s === "" || SLUG_PATTERN.test(s), "Use lowercase letters, numbers and single dashes");

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

/* ---------------- Categories ---------------- */

const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(100),
  slug: slugField,
  parentId: z.union([z.literal(""), z.coerce.number().int().positive()]),
  description: z.string().trim().max(500),
  sortOrder: z.coerce.number().int().min(-10000).max(10000),
  isActive: checkbox,
  showInNav: checkbox,
  seoTitle: z.string().trim().max(70),
  seoDescription: z.string().trim().max(170),
});

export async function saveCategoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("categories.edit");
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const parentId = d.parentId === "" ? null : d.parentId;

  if (parentId != null) {
    if (parentId === id) return { message: "A category cannot be inside itself.", fieldErrors: { parentId: "Choose a different parent" } };
    const parent = await db.category.findUnique({ where: { id: parentId }, select: { parentId: true } });
    // Two levels only (category > sub-category), which keeps menus simple.
    if (!parent || parent.parentId != null) return { message: "Choose a top-level category as the parent.", fieldErrors: { parentId: "Only top-level categories can be parents" } };
    if (id && (await db.category.count({ where: { parentId: id } })) > 0) {
      return { message: "This category has sub-categories, so it must stay at the top level.", fieldErrors: { parentId: "Move or delete its sub-categories first" } };
    }
  }

  const data = {
    name: d.name,
    slug: d.slug || slugify(d.name),
    parentId,
    description: d.description,
    sortOrder: d.sortOrder,
    isActive: d.isActive,
    showInNav: parentId == null && d.showInNav,
    seoTitle: d.seoTitle || null,
    seoDescription: d.seoDescription || null,
  };
  let saved;
  try {
    saved = id ? await db.category.update({ where: { id }, data }) : await db.category.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { message: "Another category already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "Category", saved.id, `${id ? "Updated" : "Created"} category “${saved.name}”`);
  revalidatePath("/", "layout");
  redirect(id ? `/admin/categories/${saved.id}?saved=${Date.now()}` : "/admin/categories?created=1");
}

export async function deleteCategoryAction(formData: FormData) {
  const staff = await requireStaff("categories.edit");
  const id = Number(formData.get("id"));
  const c = await db.category.findUnique({ where: { id }, include: { _count: { select: { products: true, children: true } } } });
  if (!c) redirect("/admin/categories");
  if (c._count.products > 0 || c._count.children > 0) redirect(`/admin/categories/${id}?blocked=1`);
  await db.category.delete({ where: { id } });
  await logActivity(staff.id, "delete", "Category", id, `Deleted category “${c.name}”`);
  revalidatePath("/", "layout");
  redirect("/admin/categories?deleted=1");
}

/* ---------------- Brands ---------------- */

const brandSchema = z.object({
  name: z.string().trim().min(1, "Enter a brand name").max(100),
  slug: slugField,
  isActive: checkbox,
});

export async function saveBrandAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("brands.edit");
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const parsed = brandSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const data = { name: parsed.data.name, slug: parsed.data.slug || slugify(parsed.data.name), isActive: parsed.data.isActive };
  let saved;
  try {
    saved = id ? await db.brand.update({ where: { id }, data }) : await db.brand.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { message: "Another brand already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "Brand", saved.id, `${id ? "Updated" : "Created"} brand “${saved.name}”`);
  revalidatePath("/", "layout");
  return { ok: true, message: id ? `Saved “${saved.name}”.` : `Added “${saved.name}”.` };
}

export async function deleteBrandAction(formData: FormData) {
  const staff = await requireStaff("brands.edit");
  const id = Number(formData.get("id"));
  const b = await db.brand.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!b) redirect("/admin/brands");
  // Products keep existing and simply show no brand (onDelete: SetNull).
  await db.brand.delete({ where: { id } });
  await logActivity(staff.id, "delete", "Brand", id, `Deleted brand “${b.name}” (${b._count.products} products now have no brand)`);
  revalidatePath("/", "layout");
  redirect("/admin/brands?deleted=1");
}
