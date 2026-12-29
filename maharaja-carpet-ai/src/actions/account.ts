"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  createSession, destroyAllSessions, destroySession, hashPassword, loginSucceeded,
  requestMeta, sha256, startLogin, takeTurn, verifyPassword,
} from "@/lib/auth";
import { CUSTOMER_COOKIE, CUSTOMER_SESSION_DAYS, getCurrentCustomer, requireCustomer, safeNext } from "@/lib/customer-auth";
import { mergeGuestCart } from "@/lib/cart";
import { addressFromForm, addressSchema, fieldErrorsOf } from "@/lib/address";
import { normaliseMobile } from "@/lib/india";
import { mailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { getSiteSettings } from "@/lib/settings";
import { FOR_SALE } from "@/lib/for-sale";

export type FormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(200, "Use at most 200 characters")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letters and at least one number");

let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync(randomBytes(16).toString("hex"), 12));

async function signIn(userId: number) {
  await createSession(userId, CUSTOMER_COOKIE, CUSTOMER_SESSION_DAYS);
  await mergeGuestCart(userId);
}

// ── Registration ────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email,
  phone: z.string().trim().transform((v, ctx) => {
    const m = normaliseMobile(v);
    if (!m) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number" });
    return m ?? "";
  }),
  password: newPassword,
});

export async function registerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(["name", "email", "phone", "password"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  const d = parsed.data;

  // Slow down automated sign-ups: at most 10 new accounts per hour from one address.
  const { ip } = await requestMeta();
  if (!(await takeTurn("registration", ip))) return { message: "Too many new accounts from this connection. Please try again later." };

  if (await db.user.findUnique({ where: { email: d.email }, select: { id: true } })) {
    return { message: "This email is already registered.", fieldErrors: { email: "Already registered. Sign in, or reset your password." } };
  }
  const user = await db.user.create({
    data: { name: d.name, email: d.email, phone: d.phone, passwordHash: await hashPassword(d.password), kind: "customer" },
  });
  await signIn(user.id);
  redirect(safeNext(fd.get("next")));
}

// ── Sign in / out ───────────────────────────────────────────

export async function customerLoginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1).max(200) }).safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { message: "Enter your email address and password." };
  const { ip } = await requestMeta();
  const attempt = await startLogin("customer", parsed.data.email, ip);
  if (attempt === null) {
    return { message: "Too many failed attempts. For your security, please wait 15 minutes and try again." };
  }
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? getDummyHash());
  if (!user || !ok || !user.isActive || user.kind !== "customer") {
    return { message: "That email and password combination is not correct." };
  }
  await loginSucceeded(attempt);
  await signIn(user.id);
  redirect(safeNext(fd.get("next")));
}

export async function customerLogoutAction() {
  await destroySession(CUSTOMER_COOKIE);
  revalidatePath("/", "layout");
  redirect("/");
}

// ── Password reset ──────────────────────────────────────────

const RESET_MINUTES = 60;

export async function requestPasswordResetAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return { message: "Enter a valid email address.", fieldErrors: { email: "Enter a valid email address" } };

  if (!mailConfigured() && process.env.NODE_ENV === "production") {
    return { ok: false, message: "Password reset by email is not available yet. Please contact us and we will help you get back into your account." };
  }

  if (!(await takeTurn("reset", (await requestMeta()).ip))) return { message: "Too many requests from this connection. Please try again in an hour, or contact us." };

  // Done after the answer has gone out: neither the words nor the waiting time tell whether an account exists.
  after(() => sendResetLink(parsed.data).catch((e) => console.error("Password reset email failed:", e)));

  if (!mailConfigured()) {
    // Development without email: say so plainly rather than pretending something was sent.
    return { ok: true, message: "Email is not set up on this site yet, so no email was sent. (Development: if the account exists, the reset link is in the server log.)" };
  }
  return { ok: true, message: `If an account exists for ${parsed.data}, we have emailed a link to reset the password. It works for ${RESET_MINUTES} minutes.` };
}

async function sendResetLink(address: string) {
  const user = await db.user.findUnique({ where: { email: address } });
  if (!user || user.kind !== "customer" || !user.isActive) return;
  if ((await db.passwordReset.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 3600_000) } } })) >= 3) return;
  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } });
  const { brandName } = await getSiteSettings();
  const r = await sendMail(
    user.email,
    `Reset your ${brandName} password`,
    `Hello ${user.name},\n\nUse this link to choose a new password. It works once, for ${RESET_MINUTES} minutes:\n${siteUrl(`/account/reset-password?token=${token}`)}\n\nIf you did not ask for this, you can ignore this email.`,
  );
  if (!r.sent) console.error("A password reset email could not be sent.");
}

export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  const pw = newPassword.safeParse(fd.get("password"));
  if (!pw.success) return { message: pw.error.issues[0].message, fieldErrors: { password: pw.error.issues[0].message } };
  const reset = token ? await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } }) : null;
  if (!reset || reset.usedAt || reset.expiresAt < new Date() || reset.user.kind !== "customer" || !reset.user.isActive) {
    return { message: "This reset link has expired or was already used. Please ask for a new one." };
  }
  const passwordHash = await hashPassword(pw.data);
  const changed = await db.$transaction(async (tx) => {
    // The link works once, even when it is sent twice at the same moment.
    const used = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count === 0) return false;
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.passwordReset.updateMany({ where: { userId: reset.userId, usedAt: null }, data: { usedAt: new Date() } });
    return true;
  });
  if (!changed) return { message: "This reset link has expired or was already used. Please ask for a new one." };
  await destroyAllSessions(reset.userId);
  await signIn(reset.userId);
  redirect("/account?password=reset");
}

// ── Profile and password ────────────────────────────────────

export async function updateProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCustomer("/account/profile");
  const parsed = registerSchema.pick({ name: true, phone: true }).safeParse({ name: String(fd.get("name") ?? ""), phone: String(fd.get("phone") ?? "") });
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  await db.user.update({ where: { id: me.id }, data: parsed.data });
  revalidatePath("/account", "layout");
  return { ok: true, message: "Your details have been saved." };
}

export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCustomer("/account/profile");
  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(String(fd.get("current") ?? ""), user.passwordHash))) {
    return { message: "Your current password is not correct.", fieldErrors: { current: "Not correct" } };
  }
  const pw = newPassword.safeParse(fd.get("password"));
  if (!pw.success) return { message: pw.error.issues[0].message, fieldErrors: { password: pw.error.issues[0].message } };
  const passwordHash = await hashPassword(pw.data);
  await db.$transaction([
    db.user.update({ where: { id: me.id }, data: { passwordHash } }),
    // Reset links that were emailed earlier stop working.
    db.passwordReset.updateMany({ where: { userId: me.id, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  // Sign out other devices, keep this one signed in.
  await destroyAllSessions(me.id);
  await createSession(me.id, CUSTOMER_COOKIE, CUSTOMER_SESSION_DAYS);
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

// ── Saved addresses ─────────────────────────────────────────

export async function saveAddressAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCustomer("/account/addresses");
  const parsed = addressSchema.safeParse(addressFromForm(fd));
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  const label = String(fd.get("label") ?? "").trim().slice(0, 30);
  const id = Number(fd.get("id")) || null;
  const makeDefault = fd.get("isDefault") === "on";

  const count = await db.address.count({ where: { userId: me.id } });
  if (!id && count >= 10) return { message: "You can save up to 10 addresses. Delete one first." };
  await db.$transaction(async (tx) => {
    if (makeDefault || count === 0) await tx.address.updateMany({ where: { userId: me.id }, data: { isDefault: false } });
    const data = { ...parsed.data, label, ...(makeDefault || count === 0 ? { isDefault: true } : {}) };
    if (id) {
      const r = await tx.address.updateMany({ where: { id, userId: me.id }, data });
      if (r.count === 0) throw new Error("Address not found");
    } else {
      await tx.address.create({ data: { ...data, userId: me.id } });
    }
  });
  revalidatePath("/account", "layout");
  redirect("/account/addresses?saved=1");
}

export async function deleteAddressAction(fd: FormData) {
  const me = await requireCustomer("/account/addresses");
  const id = Number(fd.get("id"));
  const addr = await db.address.findFirst({ where: { id, userId: me.id } });
  if (!addr) return;
  await db.address.delete({ where: { id: addr.id } });
  if (addr.isDefault) {
    const next = await db.address.findFirst({ where: { userId: me.id }, orderBy: { updatedAt: "desc" } });
    if (next) await db.address.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  revalidatePath("/account", "layout");
}

// ── Wishlist ────────────────────────────────────────────────

/** Adds or removes a product. Guests are asked to sign in first and come back to the product. */
export async function toggleWishlistAction(fd: FormData) {
  const productId = Number(fd.get("productId"));
  const back = safeNext(fd.get("back"), "/wishlist");
  const me = await getCurrentCustomer();
  if (!me) redirect(`/account/login?next=${encodeURIComponent(back)}&reason=wishlist`);
  if (!Number.isInteger(productId) || productId <= 0) return;
  const existing = await db.wishlistItem.findUnique({ where: { userId_productId: { userId: me.id, productId } } });
  if (existing) await db.wishlistItem.delete({ where: { id: existing.id } });
  else if (await db.product.findFirst({ where: { id: productId, ...FOR_SALE }, select: { id: true } })) {
    await db.wishlistItem.create({ data: { userId: me.id, productId } });
  }
  revalidatePath("/", "layout");
}
