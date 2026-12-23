"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { logActivity } from "@/lib/activity";
import { requireStaff } from "@/lib/auth";
import { isYmd } from "@/lib/booking-dates";
import { CODE_PATTERN, couponWorth, normaliseCode } from "@/lib/coupon-rules";
import { db } from "@/lib/db";
import { rupeesToPaise } from "@/lib/money";
import { deleteSiteImage, saveSiteImage } from "@/lib/site-images";
import { slugify, SLUG_PATTERN } from "@/lib/slug";
import { UploadError } from "@/lib/uploads";

/** Admin > Coupons and Admin > Campaigns. */

export type OfferState = { message: string; ok?: boolean; fieldErrors?: Record<string, string> } | null;

const BAD = "Please correct the highlighted fields.";
const refresh = () => revalidatePath("/", "layout");
const checkbox = z.preprocess((v) => v === "on" || v === "1", z.boolean());
const date = z.string().trim().refine((s) => s === "" || isYmd(s), "Enter a real date");
const errs = (e: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0])] ??= i.message;
  return out;
};
/** Rupees typed in a form. Empty = null. */
const rupees = z.string().trim().transform((s, ctx) => {
  if (s === "") return null;
  const p = rupeesToPaise(s);
  if (p == null || p > 1_000_000_000_00) ctx.addIssue({ code: "custom", message: "Enter an amount in rupees, e.g. 500" });
  return p ?? 0;
});
/** A whole number from 1, or empty. */
const limit = z.string().trim().refine((s) => s === "" || (/^\d{1,7}$/.test(s) && Number(s) >= 1), "Enter a whole number, or leave it empty").transform((s) => (s === "" ? null : Number(s)));
const order = z.coerce.number("Enter a whole number").int("Enter a whole number").min(-10000).max(10000);

const ids = (fd: FormData, name: string) => [...new Set(fd.getAll(name).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
/** Only products and categories that still exist. */
async function picked(fd: FormData) {
  const [categories, products] = await Promise.all([
    db.category.findMany({ where: { id: { in: ids(fd, "categoryIds") } }, select: { id: true } }),
    db.product.findMany({ where: { id: { in: ids(fd, "productIds") } }, select: { id: true } }),
  ]);
  return { categories, products };
}
const taken = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/* ---------------- Coupons ---------------- */

const couponSchema = z
  .object({
    code: z.string().transform(normaliseCode).refine((s) => CODE_PATTERN.test(s), "Use 3 to 24 letters, numbers or dashes"),
    description: z.string().trim().max(120),
    kind: z.enum(["percent", "amount", "delivery"]),
    percent: z.string().trim().default(""),
    amount: rupees.default(null),
    maxDiscount: rupees.default(null),
    minOrder: rupees,
    startsOn: date,
    endsOn: date,
    totalLimit: limit,
    perCustomerLimit: limit,
    scope: z.enum(["all", "selected"]),
    firstOrderOnly: checkbox,
    excludeSale: checkbox,
    isActive: checkbox,
  })
  .superRefine((d, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (d.kind === "percent" && !(/^\d{1,2}$/.test(d.percent) && Number(d.percent) >= 1)) bad("percent", "Enter a whole number from 1 to 99");
    if (d.kind === "percent" && d.maxDiscount === 0) bad("maxDiscount", "Enter more than ₹0, or leave it empty");
    if (d.kind === "amount") {
      if (!d.amount) bad("amount", "Enter the amount to take off, e.g. 500");
      else if ((d.minOrder ?? 0) < d.amount + 100) bad("minOrder", "Must be more than the discount, so an order never becomes free");
    }
    if (d.startsOn && d.endsOn && d.endsOn < d.startsOn) bad("endsOn", "The last day is before the first day");
  });

export async function saveCouponAction(_p: OfferState, fd: FormData): Promise<OfferState> {
  const staff = await requireStaff("coupons.edit");
  const id = Number(fd.get("id")) || null;
  const p = couponSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { message: BAD, fieldErrors: errs(p.error) };
  const d = p.data;
  const choice = d.scope === "selected" ? await picked(fd) : { categories: [], products: [] };
  if (d.scope === "selected" && choice.categories.length + choice.products.length === 0) return { message: BAD, fieldErrors: { scope: "Tick at least one category or product below" } };

  const data = {
    code: d.code,
    description: d.description,
    kind: d.kind,
    percent: d.kind === "percent" ? Number(d.percent) : 0,
    amountPaise: d.kind === "amount" ? d.amount! : 0,
    maxDiscountPaise: d.kind === "percent" ? d.maxDiscount : null,
    minOrderPaise: d.minOrder ?? 0,
    startsOn: d.startsOn,
    endsOn: d.endsOn,
    totalLimit: d.totalLimit,
    perCustomerLimit: d.perCustomerLimit,
    scope: d.scope,
    firstOrderOnly: d.firstOrderOnly,
    excludeSale: d.excludeSale,
    isActive: d.isActive,
  };
  if (id && !(await db.coupon.findUnique({ where: { id }, select: { id: true } }))) return { message: "This coupon no longer exists." };
  let saved;
  try {
    saved = id
      ? await db.coupon.update({ where: { id }, data: { ...data, categories: { set: choice.categories }, products: { set: choice.products } } })
      : await db.coupon.create({ data: { ...data, categories: { connect: choice.categories }, products: { connect: choice.products } } });
  } catch (e) {
    if (taken(e)) return { message: "Another coupon already uses this code.", fieldErrors: { code: "Choose a different code" } };
    throw e;
  }
  await logActivity(staff.id, id ? "update" : "create", "Coupon", saved.id, `${id ? "Updated" : "Created"} coupon ${saved.code}: ${couponWorth(saved)}${saved.isActive ? "" : " (switched off)"}`);
  refresh();
  redirect(`/admin/coupons/${saved.id}?saved=${Date.now()}`);
}

export async function deleteCouponAction(_p: OfferState, fd: FormData): Promise<OfferState> {
  const staff = await requireStaff("coupons.edit");
  const c = await db.coupon.findUnique({ where: { id: Number(fd.get("id")) || 0 }, include: { _count: { select: { orders: true } } } });
  if (!c) return { message: "Already deleted." };
  // Orders keep pointing at their coupon, so one that was used can only be switched off.
  if (c._count.orders > 0) return { message: "This code was used on orders, so it can't be deleted. Untick “Customers can use this code” and save to switch it off." };
  await db.coupon.delete({ where: { id: c.id } });
  await logActivity(staff.id, "delete", "Coupon", c.id, `Deleted coupon ${c.code}`);
  refresh();
  redirect("/admin/coupons?deleted=1");
}

/* ---------------- Campaigns ---------------- */

const campaignSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a title").max(90),
    slug: z.string().trim().max(100).refine((s) => s === "" || SLUG_PATTERN.test(s), "Use lowercase letters, numbers and single dashes"),
    summary: z.string().trim().max(200),
    body: z.string().max(6000).transform((s) => s.replace(/\r\n?/g, "\n").trim()),
    imageAlt: z.string().trim().max(200),
    buttonLabel: z.string().trim().max(40),
    buttonUrl: z.string().trim().max(300).refine((s) => s === "" || /^\/(?!\/)/.test(s) || /^https:\/\/[^\s]+$/.test(s), "Start with / for a page on this site, or use a full https:// address"),
    startsOn: date,
    endsOn: date,
    sortOrder: order,
    couponId: z.coerce.number().int().min(0),
    showOnHome: checkbox,
    showInBar: checkbox,
    isPublished: checkbox,
    seoTitle: z.string().trim().max(70),
    seoDescription: z.string().trim().max(170),
  })
  .superRefine((d, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (d.startsOn && d.endsOn && d.endsOn < d.startsOn) bad("endsOn", "The last day is before the first day");
    if (d.buttonLabel && !d.buttonUrl) bad("buttonUrl", "Enter where the button goes");
    if (d.buttonUrl && !d.buttonLabel) bad("buttonLabel", "Enter the words on the button");
  });

export async function saveCampaignAction(_p: OfferState, fd: FormData): Promise<OfferState> {
  const staff = await requireStaff("campaigns.edit");
  const id = Number(fd.get("id")) || null;
  const p = campaignSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { message: BAD, fieldErrors: errs(p.error) };
  const { couponId, seoTitle, seoDescription, ...rest } = p.data;
  const slug = rest.slug || slugify(rest.title);
  if (!slug) return { message: BAD, fieldErrors: { slug: "Enter a web address" } };
  const old = id ? await db.campaign.findUnique({ where: { id } }) : null;
  if (id && !old) return { message: "This campaign no longer exists." };
  if (couponId && !(await db.coupon.findUnique({ where: { id: couponId }, select: { id: true } }))) return { message: BAD, fieldErrors: { couponId: "This coupon no longer exists" } };
  const clash = await db.campaign.findFirst({ where: { slug, id: { not: id ?? 0 } }, select: { id: true } });
  if (clash) return { message: "Another campaign already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };

  const choice = await picked(fd);
  const file = fd.get("image");
  let imageUrl = old?.imageUrl ?? null;
  if (file instanceof File && file.size > 0) {
    if (!rest.imageAlt) return { message: BAD, fieldErrors: { imageAlt: "Describe the picture in a few words" } };
    try {
      imageUrl = await saveSiteImage(file, "campaigns");
    } catch (e) {
      if (e instanceof UploadError) return { message: BAD, fieldErrors: { image: e.message } };
      throw e;
    }
  } else if (fd.get("removeImage") === "on") imageUrl = null;

  const data = { ...rest, slug, imageUrl, couponId: couponId || null, seoTitle: seoTitle || null, seoDescription: seoDescription || null };
  let saved;
  try {
    saved = id
      ? await db.campaign.update({ where: { id }, data: { ...data, categories: { set: choice.categories }, products: { set: choice.products } } })
      : await db.campaign.create({ data: { ...data, categories: { connect: choice.categories }, products: { connect: choice.products } } });
  } catch (e) {
    if (imageUrl !== (old?.imageUrl ?? null)) await deleteSiteImage(imageUrl);
    if (taken(e)) return { message: "Another campaign already uses this web address.", fieldErrors: { slug: "Choose a different web address" } };
    throw e;
  }
  if (old?.imageUrl && old.imageUrl !== saved.imageUrl) await deleteSiteImage(old.imageUrl);
  await logActivity(staff.id, id ? "update" : "create", "Campaign", saved.id, `${id ? "Updated" : "Created"} campaign “${saved.title}”${saved.isPublished ? " (published)" : " (not published)"}`);
  refresh();
  redirect(`/admin/campaigns/${saved.id}?saved=${Date.now()}`);
}

export async function deleteCampaignAction(_p: OfferState, fd: FormData): Promise<OfferState> {
  const staff = await requireStaff("campaigns.edit");
  const c = await db.campaign.findUnique({ where: { id: Number(fd.get("id")) || 0 } });
  if (!c) return { message: "Already deleted." };
  await db.campaign.delete({ where: { id: c.id } });
  await deleteSiteImage(c.imageUrl);
  await logActivity(staff.id, "delete", "Campaign", c.id, `Deleted campaign “${c.title}”`);
  refresh();
  redirect("/admin/campaigns?deleted=1");
}
