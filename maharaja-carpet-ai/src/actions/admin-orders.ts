"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff, requireAnyStaff } from "@/lib/auth";
import { deleteSiteImage, saveSiteImage } from "@/lib/site-images";
import { UploadError } from "@/lib/uploads";
import { logActivity } from "@/lib/activity";
import { cancelOrder, changeStock, CheckoutError } from "@/lib/orders";
import { NEXT_STATUSES, ORDER_STATUS_LABEL } from "@/lib/order-labels";
import { sendMail, siteUrl } from "@/lib/mail";
import { getSiteSettings } from "@/lib/settings";
import { isGstin, isIndianState, isPincode, normaliseMobile, stateCode } from "@/lib/india";
import { rupeesToPaise } from "@/lib/money";

export type AdminFormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const done = (orderId: number) => revalidatePath(`/admin/orders/${orderId}`);

// ── Orders ──────────────────────────────────────────────────

export async function updateOrderStatusAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireStaff("orders.edit");
  const orderId = Number(fd.get("orderId"));
  const status = String(fd.get("status") ?? "");
  const tracking = String(fd.get("trackingInfo") ?? "").trim().slice(0, 300);
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { message: "Order not found." };
  if (!(NEXT_STATUSES[order.status] ?? []).includes(status)) {
    return { message: `An order that is “${ORDER_STATUS_LABEL[order.status]}” cannot be moved to “${ORDER_STATUS_LABEL[status] ?? status}”.` };
  }
  const now = new Date();
  await db.order.update({
    where: { id: orderId },
    data: {
      status,
      ...(tracking ? { trackingInfo: tracking } : {}),
      ...(status === "shipped" ? { shippedAt: now } : {}),
      ...(status === "delivered" ? { deliveredAt: now } : {}),
    },
  });
  await db.orderEvent.create({
    data: { orderId, status, byUserId: staff.id, note: [`Status changed to ${ORDER_STATUS_LABEL[status]}.`, tracking && status === "shipped" ? `Tracking: ${tracking}` : "", note].filter(Boolean).join(" ") },
  });
  await logActivity(staff.id, "update", "Order", orderId, `Order ${order.number}: ${ORDER_STATUS_LABEL[order.status]} → ${ORDER_STATUS_LABEL[status]}`);

  if (status === "shipped" || status === "delivered") {
    const { brandName } = await getSiteSettings();
    const r = await sendMail(
      order.email,
      `${brandName}: order ${order.number} ${status === "shipped" ? "has been dispatched" : "has been delivered"}`,
      `Hello ${order.customerName},\n\nYour order ${order.number} ${status === "shipped" ? "is on its way" : "has been delivered"}.${tracking ? `\nTracking: ${tracking}` : ""}\n\nView your order:\n${siteUrl(`/order/${order.number}?t=${order.accessToken}`)}`,
    );
    if (r.sent) await db.orderEvent.create({ data: { orderId, status, note: `Email sent to ${order.email}.` } });
  }
  done(orderId);
  return { ok: true, message: `Order is now “${ORDER_STATUS_LABEL[status]}”.` };
}

export async function cancelOrderAdminAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireStaff("orders.edit");
  const orderId = Number(fd.get("orderId"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) return { message: "Please give a reason for cancelling.", fieldErrors: { reason: "Required" } };
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { message: "Order not found." };
  try {
    await cancelOrder(orderId, { note: `Cancelled by the store: ${reason}`, byUserId: staff.id });
  } catch (e) {
    if (e instanceof CheckoutError) return { message: e.message };
    throw e;
  }
  await logActivity(staff.id, "cancel", "Order", orderId, `Cancelled order ${order.number}: ${reason}`);
  done(orderId);
  return {
    ok: true,
    message: order.paymentStatus === "paid"
      ? "Order cancelled and stock returned. The customer had paid: issue the refund in the Razorpay dashboard, then record it below."
      : "Order cancelled and stock returned.",
  };
}

export async function markRefundedAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireAnyStaff(["orders.edit", "payments.edit"]);
  const orderId = Number(fd.get("orderId"));
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 100);
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentStatus !== "paid" || order.status !== "cancelled") return { message: "Only cancelled, paid orders can be marked refunded." };
  if (reference.length < 3) return { message: "Enter the refund reference from the payment gateway.", fieldErrors: { reference: "Required" } };
  await db.order.update({ where: { id: orderId }, data: { paymentStatus: "refunded" } });
  await db.orderEvent.create({ data: { orderId, status: "cancelled", byUserId: staff.id, note: `Refund recorded (reference ${reference}).` } });
  await logActivity(staff.id, "refund", "Order", orderId, `Recorded refund for ${order.number} (${reference})`);
  done(orderId);
  return { ok: true, message: "Refund recorded." };
}

export async function saveAdminNoteAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  await requireStaff("orders.edit");
  const orderId = Number(fd.get("orderId"));
  await db.order.update({ where: { id: orderId }, data: { adminNote: String(fd.get("adminNote") ?? "").slice(0, 2000) } });
  done(orderId);
  return { ok: true, message: "Note saved." };
}

// ── Stock ───────────────────────────────────────────────────

export async function adjustStockAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireStaff("inventory.edit");
  const parsed = z
    .object({
      productId: z.coerce.number().int().positive(),
      variantId: z.union([z.literal(""), z.coerce.number().int().positive()]),
      mode: z.enum(["set", "add", "remove"]),
      amount: z.coerce.number().int().min(0, "Enter 0 or more").max(1_000_000),
      note: z.string().trim().max(200).default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Enter a whole number of units." };
  const { productId, mode, amount, note } = parsed.data;
  const variantId = parsed.data.variantId === "" ? null : parsed.data.variantId;

  const current = variantId
    ? (await db.productVariant.findFirst({ where: { id: variantId, productId }, select: { stock: true } }))?.stock
    : (await db.product.findUnique({ where: { id: productId }, select: { stock: true, _count: { select: { variants: true } } } }).then((p) => (p && p._count.variants === 0 ? p.stock : undefined)));
  if (current === undefined) return { message: "That product or option was not found (products with options are adjusted per option)." };

  const change = mode === "set" ? amount - current : mode === "add" ? amount : -amount;
  if (change === 0) return { ok: true, message: "No change." };
  if (current + change < 0) return { message: `Only ${current} in stock; cannot remove ${amount}.` };
  await db.$transaction((tx) => changeStock(tx, { productId, variantId }, change, { reason: "adjustment", note: note || "Manual adjustment", userId: staff.id }));
  await logActivity(staff.id, "stock", "Product", productId, `Stock ${change > 0 ? "+" : ""}${change}${variantId ? ` (option ${variantId})` : ""}${note ? `: ${note}` : ""}`);
  revalidatePath("/", "layout");
  return { ok: true, message: `Stock changed by ${change > 0 ? "+" : ""}${change}. Now ${current + change}.` };
}

// ── Store settings ──────────────────────────────────────────

export async function saveSettingsAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireStaff("settings.edit");
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const errors: Record<string, string> = {};

  const brandName = g("brandName");
  if (brandName.length < 2 || brandName.length > 60) errors.brandName = "2 to 60 characters";
  const email = g("email");
  if (email && !z.string().email().safeParse(email).success) errors.email = "Enter a valid email";
  const phone = g("phone");
  if (phone && !normaliseMobile(phone) && !/^[\d\s+()-]{6,20}$/.test(phone)) errors.phone = "Enter a valid phone number";
  const whatsapp = g("whatsappNumber").replace(/\D/g, "");
  if (whatsapp && !/^91[6-9]\d{9}$/.test(whatsapp)) errors.whatsappNumber = "Use 91 followed by the 10-digit mobile number, e.g. 919876543210";
  const state = g("state");
  if (state && !isIndianState(state)) errors.state = "Choose a state";
  const pincode = g("pincode");
  if (pincode && !isPincode(pincode)) errors.pincode = "6-digit PIN code";
  const gstin = g("gstin").toUpperCase();
  if (gstin && !isGstin(gstin)) errors.gstin = "Enter a valid 15-character GSTIN";
  else if (gstin && state && gstin.slice(0, 2) !== stateCode(state)) errors.gstin = `This GSTIN belongs to a different state than ${state}`;
  if (gstin && !state) errors.state = "Choose the state your GSTIN is registered in";

  const fee = rupeesToPaise(g("deliveryFee") || "0");
  if (fee == null || fee > 10_000_000) errors.deliveryFee = "Enter an amount in rupees";
  const freeRaw = g("freeDeliveryAbove");
  const freeAbove = freeRaw ? rupeesToPaise(freeRaw) : null;
  if (freeRaw && freeAbove == null) errors.freeDeliveryAbove = "Enter an amount in rupees, or leave empty";
  const invoicePrefix = g("invoicePrefix").toUpperCase() || "INV";
  if (!/^[A-Z0-9-]{1,10}$/.test(invoicePrefix) || invoicePrefix === "TEST") errors.invoicePrefix = "1 to 10 letters, numbers or dashes (not TEST)";

  const social = { socialFacebook: ["facebook.com", "fb.com"], socialInstagram: ["instagram.com"], socialYoutube: ["youtube.com", "youtu.be"], socialLinkedin: ["linkedin.com"] };
  const links: Record<string, string> = {};
  for (const [key, hosts] of Object.entries(social)) {
    const v = g(key);
    links[key] = v;
    if (!v) continue;
    let u: URL | null = null;
    try { u = new URL(v); } catch { /* not an address */ }
    if (!u || u.protocol !== "https:" || v.length > 200 || !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) errors[key] = `Paste the full address, starting with https://www.${hosts[0]}/`;
  }

  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };

  const data = {
    ...links,
    brandName,
    tagline: g("tagline").slice(0, 120),
    phone,
    email,
    whatsappNumber: whatsapp,
    addressLine: g("addressLine").slice(0, 200),
    city: g("city").slice(0, 60),
    state,
    pincode,
    gstin,
    businessHours: g("businessHours").slice(0, 100),
    deliveryFeePaise: fee!,
    freeDeliveryAbovePaise: freeAbove,
    invoicePrefix,
  };
  await db.siteSetting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  await logActivity(staff.id, "update", "Settings", 1, "Updated store settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved." };
}

/** Replaces or removes the logo shown in the header and footer. */
export async function saveLogoAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const staff = await requireStaff("settings.edit");
  const before = (await db.siteSetting.findUnique({ where: { id: 1 }, select: { logoUrl: true } }))?.logoUrl ?? null;
  let logoUrl: string | null = null;
  if (fd.get("intent") !== "remove") {
    const file = fd.get("logo");
    if (!(file instanceof File) || file.size === 0) return { message: "Choose an image first." };
    try {
      logoUrl = await saveSiteImage(file, "branding");
    } catch (e) {
      if (e instanceof UploadError) return { message: e.message };
      throw e;
    }
  }
  await db.siteSetting.update({ where: { id: 1 }, data: { logoUrl } });
  await deleteSiteImage(before);
  await logActivity(staff.id, "update", "Settings", 1, logoUrl ? "Changed the logo" : "Removed the logo image");
  revalidatePath("/", "layout");
  return { ok: true, message: logoUrl ? "Logo saved." : "Logo removed. The standard mark is shown." };
}
