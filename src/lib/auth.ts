import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { hasPermission, type Permission } from "@/lib/permissions";

/**
 * Staff sign-in for the admin dashboard.
 * - Passwords are hashed with bcrypt (never stored in plain text).
 * - The browser gets a random token in an httpOnly cookie; only its SHA-256 hash is stored.
 * - Repeated failed sign-ins are blocked for 15 minutes.
 */

export const SESSION_COOKIE = "staff_session";
const SESSION_DAYS = 7;
const MAX_FAILURES = 5;
const MAX_FAILURES_PER_IP = 20;
/** Wrong tries on one account from all connections together. */
const MAX_FAILURES_PER_ACCOUNT = 30;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

/**
 * Call before checking a password. Returns null when there were too many wrong tries, otherwise the id for loginSucceeded().
 * - The try is written down first and counted after, so many tries at the same moment can't slip through.
 * - Staff and customer sign-ins are counted apart, and five wrong tries only block the connection they came from:
 *   a stranger can't lock the owner out. When an account is attacked from many connections at once, only
 *   connections that signed in to it before may go on.
 */
export async function startLogin(kind: "staff" | "customer", email: string, ip: string): Promise<number | null> {
  const account = kind === "staff" ? email : `customer:${email}`;
  const mine = await db.loginAttempt.create({ data: { email: account, ipAddress: ip, succeeded: false } });
  const earlier = { id: { lt: mine.id }, succeeded: false, createdAt: { gte: new Date(Date.now() - FAILURE_WINDOW_MS) } };
  const [here, byIp, everywhere] = await Promise.all([
    db.loginAttempt.count({ where: { ...earlier, email: account, ipAddress: ip } }),
    db.loginAttempt.count({ where: { ...earlier, ipAddress: ip } }),
    db.loginAttempt.count({ where: { ...earlier, email: account } }),
  ]);
  let blocked = here >= MAX_FAILURES || byIp >= MAX_FAILURES_PER_IP;
  if (!blocked && everywhere >= MAX_FAILURES_PER_ACCOUNT) {
    blocked = (await db.loginAttempt.count({ where: { email: account, ipAddress: ip, succeeded: true } })) === 0;
  }
  if (!blocked) return mine.id;
  // Refused tries are not kept, so waiting 15 minutes is always enough.
  await db.loginAttempt.deleteMany({ where: { id: mine.id } });
  return null;
}

export async function loginSucceeded(attemptId: number) {
  await db.loginAttempt.updateMany({ where: { id: attemptId }, data: { succeeded: true } });
}

/**
 * Slows down automated use of a form: at most `max` per hour from one connection.
 * Returns null when there were too many. giveBack() is for when nothing came of it.
 */
export async function takeTurn(form: "registration" | "booking" | "quote" | "order", ip: string, max = 10) {
  const email = `(${form})`;
  const mine = await db.loginAttempt.create({ data: { email, ipAddress: ip, succeeded: true } });
  const giveBack = async () => void (await db.loginAttempt.deleteMany({ where: { id: mine.id } }));
  const used = await db.loginAttempt.count({ where: { email, ipAddress: ip, id: { lt: mine.id }, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (used < max) return { giveBack };
  await giveBack();
  return null;
}

/** Starts a session: staff use the "staff_session" cookie, customers "customer_session". */
export async function createSession(userId: number, cookieName = SESSION_COOKIE, days = SESSION_DAYS) {
  const { ip, userAgent } = await requestMeta();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt, ipAddress: ip, userAgent } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(cookieName = SESSION_COOKIE) {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(cookieName);
}

/** Signs a user out everywhere (used after a password change or reset). */
export async function destroyAllSessions(userId: number) {
  await db.session.deleteMany({ where: { userId } });
}

/** The session row for a cookie, if valid. */
export async function sessionFromCookie(cookieName: string) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  return session;
}

export { sha256 };

export type StaffUser = { id: number; name: string; email: string; roles: string[]; permissions: Set<string>; mustChangePassword: boolean };

/** The signed-in staff member for this request, or null. */
export const getCurrentStaff = cache(async (): Promise<StaffUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { roles: { include: { role: true } } } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const u = session.user;
  if (!u.isActive || u.kind !== "staff") return null;
  // With a temporary password nothing is allowed yet, also not opening invoices, photos or PDFs by their address.
  const permissions = new Set((u.mustChangePassword ? [] : u.roles).flatMap((r) => r.role.permissions.split(",").map((p) => p.trim()).filter(Boolean)));
  return { id: u.id, name: u.name, email: u.email, roles: u.roles.map((r) => r.role.name), permissions, mustChangePassword: u.mustChangePassword };
});

/**
 * Use at the top of every admin page and every admin action.
 * Sends visitors who are not signed in to the login page, and blocks staff without the permission.
 */
export async function requireStaff(permission?: Permission, opts: { allowPasswordChange?: boolean } = {}): Promise<StaffUser> {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/admin/login");
  // Someone signed in with a temporary password must choose their own before doing anything else.
  if (staff.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/account?change=1");
  if (permission && !hasPermission(staff.permissions, permission)) redirect("/admin?denied=1");
  return staff;
}

/** Same as requireStaff, but passes when the staff member has ANY of the permissions. */
export async function requireAnyStaff(permissions: Permission[]): Promise<StaffUser> {
  const staff = await requireStaff();
  if (!permissions.some((p) => hasPermission(staff.permissions, p))) redirect("/admin?denied=1");
  return staff;
}

/** Minimum length for staff passwords (customers: 8). */
export const STAFF_PASSWORD_MIN = 12;

export function can(staff: StaffUser, permission: Permission) {
  return hasPermission(staff.permissions, permission);
}
