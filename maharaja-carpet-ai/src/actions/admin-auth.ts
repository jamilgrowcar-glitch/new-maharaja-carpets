"use server";

import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getCurrentStaff, loginSucceeded, requestMeta, startLogin, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { endPass, holderOfPass, issuePass, mfaEnabled, recoveryCodesLeft, verifySecondStep } from "@/lib/mfa";

/** `pass` is set when the password was right and two-step sign-in asks for a code next. */
export type LoginState = { error?: string; pass?: string } | null;

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

// Hash of a random value, checked when the email doesn't exist so both cases take the same time
// (otherwise response times would reveal which emails have accounts).
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync(randomBytes(16).toString("hex"), 12));

const safeNext = (formData: FormData) => {
  const next = String(formData.get("next") ?? "");
  return next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
};

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (formData.get("pass")) return codeStep(formData);
  const parsed = schema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Enter your email address and password." };
  const { email, password } = parsed.data;
  const { ip } = await requestMeta();

  const attempt = await startLogin("staff", email, ip);
  if (attempt === null) {
    return { error: "Too many failed attempts. For your security, please wait 15 minutes and try again." };
  }

  const user = await db.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? getDummyHash());

  if (!user || !ok || !user.isActive || user.kind !== "staff") {
    return { error: "That email and password combination is not correct." };
  }

  // AI copy: with two-step sign-in on, a right password only opens the code step. It does not count as a failure.
  if (await mfaEnabled(user.id)) {
    await db.loginAttempt.deleteMany({ where: { id: attempt } });
    return { pass: await issuePass(user.id) };
  }

  await loginSucceeded(attempt);
  await createSession(user.id);
  await logActivity(user.id, "login", "User", user.id, `${user.email} signed in`);
  redirect(safeNext(formData));
}

/** Second step: the code from the authenticator app, or a recovery code. Wrong codes count like wrong passwords. */
async function codeStep(formData: FormData): Promise<LoginState> {
  const pass = String(formData.get("pass") ?? "");
  const user = await holderOfPass(pass);
  if (!user) return { error: "Sign-in took too long or was already used. Please enter your password again." };
  const { ip } = await requestMeta();
  const attempt = await startLogin("staff", user.email, ip);
  if (attempt === null) {
    await endPass(user.id);
    return { error: "Too many failed attempts. For your security, please wait 15 minutes and try again." };
  }
  const how = await verifySecondStep(user.id, String(formData.get("code") ?? "").slice(0, 20));
  if (!how) return { pass, error: "That code is not correct. Use the newest code in your app, or a recovery code." };

  await loginSucceeded(attempt);
  await endPass(user.id);
  await createSession(user.id);
  const left = how === "recovery" ? await recoveryCodesLeft(user.id) : null;
  await logActivity(user.id, "login", "User", user.id, `${user.email} signed in with two-step sign-in${left !== null ? ` using a recovery code (${left} left)` : ""}`);
  redirect(safeNext(formData));
}

export async function logoutAction() {
  const staff = await getCurrentStaff();
  if (staff) await logActivity(staff.id, "logout", "User", staff.id, `${staff.email} signed out`);
  await destroySession();
  redirect("/admin/login");
}
