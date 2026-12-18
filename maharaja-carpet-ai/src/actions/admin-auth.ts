"use server";

import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getCurrentStaff, loginSucceeded, requestMeta, startLogin, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export type LoginState = { error: string } | null;

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

// Hash of a random value, checked when the email doesn't exist so both cases take the same time
// (otherwise response times would reveal which emails have accounts).
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync(randomBytes(16).toString("hex"), 12));

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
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

  await loginSucceeded(attempt);
  await createSession(user.id);
  await logActivity(user.id, "login", "User", user.id, `${user.email} signed in`);
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logoutAction() {
  const staff = await getCurrentStaff();
  if (staff) await logActivity(staff.id, "logout", "User", staff.id, `${staff.email} signed out`);
  await destroySession();
  redirect("/admin/login");
}
