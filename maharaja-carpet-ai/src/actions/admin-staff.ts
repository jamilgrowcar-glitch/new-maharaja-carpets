"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroyAllSessions, hashPassword, requireStaff, STAFF_PASSWORD_MIN, verifyPassword, type StaffUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { removeMfa } from "@/lib/mfa";
import { PERMISSIONS } from "@/lib/permissions";
import { normaliseMobile } from "@/lib/india";

export type StaffFormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const password = z
  .string()
  .min(STAFF_PASSWORD_MIN, `Use at least ${STAFF_PASSWORD_MIN} characters`)
  .max(200)
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), "Use both letters and numbers");

const isSuper = (s: StaffUser) => s.permissions.has("*");
const permsOf = (role: { permissions: string }) => role.permissions.split(",").map((p) => p.trim()).filter(Boolean);

/**
 * A staff manager may only hand out roles whose permissions they hold themselves,
 * so nobody can give themselves (or a friend) more access than they have.
 */
function canAssign(by: StaffUser, role: { permissions: string }) {
  if (isSuper(by)) return true;
  return permsOf(role).every((p) => p !== "*" && by.permissions.has(p));
}

async function activeSuperAdmins(exceptUserId?: number) {
  return db.user.count({
    where: { kind: "staff", isActive: true, id: exceptUserId ? { not: exceptUserId } : undefined, roles: { some: { role: { permissions: { contains: "*" } } } } },
  });
}

async function readRoles(fd: FormData, by: StaffUser) {
  const ids = fd.getAll("roleIds").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const roles = await db.role.findMany({ where: { id: { in: ids } } });
  const blocked = roles.filter((r) => !canAssign(by, r));
  return { roles, blocked };
}

// ── Staff accounts ──────────────────────────────────────────

const staffSchema = z.object({
  name: z.string().trim().min(2, "Enter the name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  phone: z.string().trim().max(20),
});

export async function createStaffAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const parsed = staffSchema.safeParse({ name: str(fd, "name"), email: str(fd, "email"), phone: str(fd, "phone") });
  const pw = password.safeParse(String(fd.get("password") ?? ""));
  const errors: Record<string, string> = {};
  if (!parsed.success) for (const i of parsed.error.issues) errors[String(i.path[0])] = i.message;
  if (!pw.success) errors.password = pw.error.issues[0].message;
  const phone = parsed.success && parsed.data.phone ? normaliseMobile(parsed.data.phone) : "";
  if (parsed.success && parsed.data.phone && !phone) errors.phone = "Enter a 10-digit Indian mobile number";
  const { roles, blocked } = await readRoles(fd, by);
  if (roles.length === 0) errors.roleIds = "Choose at least one role";
  if (blocked.length) errors.roleIds = `You can't give the role “${blocked[0].name}”: it has permissions you don't have.`;
  if (Object.keys(errors).length || !parsed.success || !pw.success) return { message: "Please correct the highlighted fields.", fieldErrors: errors };

  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return {
      message: existing.kind === "staff" ? "A staff account with this email already exists." : "This email belongs to a customer's shop account. Use a different email for the staff account.",
      fieldErrors: { email: "Already used" },
    };
  }
  const u = await db.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: phone ?? "",
      kind: "staff",
      passwordHash: await hashPassword(pw.data),
      mustChangePassword: true,
      roles: { create: roles.map((r) => ({ roleId: r.id })) },
    },
  });
  await logActivity(by.id, "create", "User", u.id, `Created staff account ${u.email} (${roles.map((r) => r.name).join(", ")})`);
  revalidatePath("/admin/staff");
  redirect(`/admin/staff/${u.id}?created=1`);
}

export async function updateStaffAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const id = Number(fd.get("userId"));
  const u = await db.user.findFirst({ where: { id, kind: "staff" }, include: { roles: { include: { role: true } } } });
  if (!u) return { message: "Staff account not found." };
  const parsed = staffSchema.omit({ email: true }).safeParse({ name: str(fd, "name"), phone: str(fd, "phone") });
  if (!parsed.success) return { message: "Please correct the highlighted fields.", fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const phone = parsed.data.phone ? normaliseMobile(parsed.data.phone) : "";
  if (parsed.data.phone && !phone) return { message: "Please correct the highlighted fields.", fieldErrors: { phone: "Enter a 10-digit Indian mobile number" } };

  const { roles, blocked } = await readRoles(fd, by);
  if (roles.length === 0) return { message: "Choose at least one role.", fieldErrors: { roleIds: "Required" } };
  // Roles being added or removed must both be ones this manager could give.
  const before = u.roles.map((r) => r.role);
  const removed = before.filter((r) => !roles.some((x) => x.id === r.id));
  const notAllowed = [...blocked, ...removed.filter((r) => !canAssign(by, r))];
  if (notAllowed.length) return { message: `Only someone with all of its permissions can change the role “${notAllowed[0].name}”.`, fieldErrors: { roleIds: "Not allowed" } };
  const losesSuper = before.some((r) => r.permissions.includes("*")) && !roles.some((r) => r.permissions.includes("*"));
  if (losesSuper && u.isActive && (await activeSuperAdmins(u.id)) === 0) return { message: "This is the only active Super Admin. Give another account the Super Admin role first." };

  await db.$transaction([
    db.user.update({ where: { id }, data: { name: parsed.data.name, phone: phone ?? "" } }),
    db.userRole.deleteMany({ where: { userId: id } }),
    db.userRole.createMany({ data: roles.map((r) => ({ userId: id, roleId: r.id })) }),
  ]);
  const changed = before.map((r) => r.name).sort().join(", ") !== roles.map((r) => r.name).sort().join(", ");
  await logActivity(by.id, "update", "User", id, `Updated staff ${u.email}${changed ? `: roles now ${roles.map((r) => r.name).join(", ")}` : ""}`);
  revalidatePath(`/admin/staff/${id}`);
  revalidatePath("/admin/staff");
  return { ok: true, message: "Saved." };
}

export async function setStaffActiveAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const id = Number(fd.get("userId"));
  const active = fd.get("active") === "1";
  const u = await db.user.findFirst({ where: { id, kind: "staff" }, include: { roles: { include: { role: true } } } });
  if (!u) return { message: "Staff account not found." };
  if (!active && id === by.id) return { message: "You can't disable your own account." };
  if (u.roles.some((r) => !canAssign(by, r.role))) return { message: "Only someone with all of this person's permissions can change their account." };
  if (!active && u.roles.some((r) => r.role.permissions.includes("*")) && (await activeSuperAdmins(id)) === 0) return { message: "This is the only active Super Admin and can't be disabled." };
  await db.user.update({ where: { id }, data: { isActive: active } });
  if (!active) await destroyAllSessions(id);
  await logActivity(by.id, "update", "User", id, `${active ? "Re-enabled" : "Disabled"} staff account ${u.email}`);
  revalidatePath(`/admin/staff/${id}`);
  revalidatePath("/admin/staff");
  return { ok: true, message: active ? "Account enabled. They can sign in again." : "Account disabled and signed out everywhere." };
}

export async function resetStaffPasswordAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const id = Number(fd.get("userId"));
  const u = await db.user.findFirst({ where: { id, kind: "staff" }, include: { roles: { include: { role: true } } } });
  if (!u) return { message: "Staff account not found." };
  if (id === by.id) return { message: "Change your own password from My account." };
  if (u.roles.some((r) => !canAssign(by, r.role))) return { message: "Only someone with all of this person's permissions can reset their password." };
  const pw = password.safeParse(String(fd.get("password") ?? ""));
  if (!pw.success) return { message: pw.error.issues[0].message, fieldErrors: { password: pw.error.issues[0].message } };
  await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(pw.data), mustChangePassword: true } });
  await destroyAllSessions(id);
  await logActivity(by.id, "update", "User", id, `Set a temporary password for ${u.email}`);
  return { ok: true, message: "Temporary password set. They have been signed out and must choose a new password at next sign-in. Share it with them privately." };
}

export async function signOutStaffAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const id = Number(fd.get("userId"));
  const u = await db.user.findFirst({ where: { id, kind: "staff" }, include: { roles: { include: { role: true } } } });
  if (!u) return { message: "Staff account not found." };
  if (u.roles.some((r) => !canAssign(by, r.role))) return { message: "Only someone with all of this person's permissions can do this." };
  const n = await db.session.deleteMany({ where: { userId: id } });
  await logActivity(by.id, "update", "User", id, `Signed ${u.email} out everywhere`);
  revalidatePath(`/admin/staff/${id}`);
  return { ok: true, message: n.count ? `Signed out of ${n.count} ${n.count === 1 ? "session" : "sessions"}.` : "They were not signed in." };
}

/** AI copy: turns off two-step sign-in for someone who lost their phone and their recovery codes. */
export async function resetStaffMfaAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  const id = Number(fd.get("userId"));
  if (id === by.id) return { message: "Change your own two-step sign-in in My account." };
  const u = await db.user.findFirst({ where: { id, kind: "staff" }, include: { roles: { include: { role: true } } } });
  if (!u) return { message: "Staff account not found." };
  if (u.roles.some((r) => !canAssign(by, r.role))) return { message: "Only someone with all of this person's permissions can do this." };
  await removeMfa(id);
  // Whoever has the lost phone is signed out everywhere too.
  await db.session.deleteMany({ where: { userId: id } });
  await logActivity(by.id, "update", "User", id, `Turned off two-step sign-in for ${u.email}`);
  revalidatePath(`/admin/staff/${id}`);
  return { ok: true, message: "Two-step sign-in is off for them, and they were signed out. Ask them to set it up again." };
}

// ── Roles ───────────────────────────────────────────────────

export async function saveRoleAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  // Changing what a role can do affects everyone in it, so only Super Admins may.
  const by = await requireStaff("users.manage");
  if (!isSuper(by)) return { message: "Only a Super Admin can change roles." };
  const id = Number(fd.get("roleId")) || null;
  const name = str(fd, "name").slice(0, 60);
  const description = str(fd, "description").slice(0, 200);
  const perms = [...new Set(fd.getAll("permissions").map(String))].filter((p) => p in PERMISSIONS);
  if (name.length < 2) return { message: "Please correct the highlighted fields.", fieldErrors: { name: "Enter a name" } };
  if (perms.length === 0) return { message: "Tick at least one permission.", fieldErrors: { permissions: "Required" } };
  const clash = await db.role.findFirst({ where: { name, id: id ? { not: id } : undefined } });
  if (clash) return { message: "A role with this name already exists.", fieldErrors: { name: "Already used" } };

  if (id) {
    const role = await db.role.findUnique({ where: { id } });
    if (!role) return { message: "Role not found." };
    if (role.permissions.includes("*")) return { message: "The Super Admin role always has every permission and can't be changed." };
    await db.role.update({ where: { id }, data: { name, description, permissions: perms.join(",") } });
    await logActivity(by.id, "update", "Role", id, `Changed role ${name}: ${perms.length} permissions`);
  } else {
    const role = await db.role.create({ data: { name, description, permissions: perms.join(",") } });
    await logActivity(by.id, "create", "Role", role.id, `Created role ${name}`);
    revalidatePath("/admin/staff/roles");
    redirect(`/admin/staff/roles/${role.id}?created=1`);
  }
  revalidatePath("/admin/staff/roles");
  return { ok: true, message: "Role saved. It applies at each person's next page load." };
}

export async function deleteRoleAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const by = await requireStaff("users.manage");
  if (!isSuper(by)) return { message: "Only a Super Admin can delete roles." };
  const id = Number(fd.get("roleId"));
  const role = await db.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  if (!role) return { message: "Role not found." };
  if (role.permissions.includes("*")) return { message: "The Super Admin role can't be deleted." };
  if (role._count.users > 0) return { message: `${role._count.users} staff ${role._count.users === 1 ? "account has" : "accounts have"} this role. Give them another role first.` };
  await db.role.delete({ where: { id } });
  await logActivity(by.id, "delete", "Role", id, `Deleted role ${role.name}`);
  revalidatePath("/admin/staff/roles");
  redirect("/admin/staff/roles?deleted=1");
}

// ── My account (any staff member) ───────────────────────────

export async function changeOwnPasswordAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const me = await requireStaff(undefined, { allowPasswordChange: true });
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("password") ?? "");
  const errors: Record<string, string> = {};
  if (!(await verifyPassword(current, u.passwordHash))) errors.current = "That is not your current password";
  const pw = password.safeParse(next);
  if (!pw.success) errors.password = pw.error.issues[0].message;
  else if (next === current) errors.password = "Choose a password different from the current one";
  if (next !== String(fd.get("confirm") ?? "")) errors.confirm = "The two new passwords don't match";
  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
  // Sign out every other device, then start a fresh session here.
  await destroyAllSessions(me.id);
  await createSession(me.id);
  await logActivity(me.id, "update", "User", me.id, `${me.email} changed their password`);
  if (u.mustChangePassword) redirect("/admin?password=1");
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

export async function updateOwnProfileAction(_p: StaffFormState, fd: FormData): Promise<StaffFormState> {
  const me = await requireStaff();
  const name = str(fd, "name");
  const phoneRaw = str(fd, "phone");
  const phone = phoneRaw ? normaliseMobile(phoneRaw) : "";
  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 80) errors.name = "Enter your name";
  if (phoneRaw && !phone) errors.phone = "Enter a 10-digit Indian mobile number";
  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  await db.user.update({ where: { id: me.id }, data: { name, phone: phone ?? "" } });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved." };
}
