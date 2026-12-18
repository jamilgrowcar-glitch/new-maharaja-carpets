import "server-only";
import { db } from "@/lib/db";
import type { Permission } from "@/lib/permissions";

export type NoticeKind = "approval" | "lead" | "message" | "follow_up" | "complaint" | "system";

/** Active staff who hold the permission (Super Admin holds every permission). */
export async function staffWith(permission: Permission) {
  const users = await db.user.findMany({
    where: { kind: "staff", isActive: true, mustChangePassword: false },
    select: { id: true, email: true, roles: { select: { role: { select: { permissions: true } } } } },
  });
  return users.filter((u) => u.roles.some((r) => r.role.permissions.split(",").some((p) => p.trim() === "*" || p.trim() === permission))).map((u) => ({ id: u.id, email: u.email }));
}

/** Puts a notice in the notification centre of everyone with the permission (or of one person). */
export async function notify(to: Permission | { userId: number }, n: { kind: NoticeKind; title: string; body?: string; href?: string }) {
  const ids = typeof to === "string" ? (await staffWith(to)).map((u) => u.id) : [to.userId];
  if (!ids.length) return 0;
  await db.notification.createMany({
    data: ids.map((userId) => ({ userId, kind: n.kind, title: n.title.slice(0, 200), body: (n.body ?? "").slice(0, 1000), href: n.href ?? "" })),
  });
  return ids.length;
}

export const unreadCount = (userId: number) => db.notification.count({ where: { userId, readAt: null } });
