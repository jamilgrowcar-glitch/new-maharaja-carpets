import "server-only";
import { db } from "@/lib/db";
import type { StaffUser } from "@/lib/auth";

/** Roles for the role picker, marking which ones this staff manager may hand out. */
export async function roleOptionsFor(by: StaffUser) {
  const roles = await db.role.findMany({ orderBy: { id: "asc" } });
  const isSuper = by.permissions.has("*");
  return roles.map((r) => {
    const perms = r.permissions.split(",").map((p) => p.trim()).filter(Boolean);
    return { id: r.id, name: r.name, description: r.description, allowed: isSuper || perms.every((p) => p !== "*" && by.permissions.has(p)) };
  });
}
