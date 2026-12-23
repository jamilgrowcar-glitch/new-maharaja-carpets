"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { destroyAllSessions, requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export type CustomerState = { ok?: boolean; message?: string } | null;

/** Disable or re-enable a shop account, or sign it out everywhere. Orders and bookings are never touched. */
export async function customerAccessAction(_p: CustomerState, fd: FormData): Promise<CustomerState> {
  const staff = await requireStaff("customers.edit");
  const u = await db.user.findFirst({ where: { id: Number(fd.get("id")) || 0, kind: "customer" } });
  if (!u) return { message: "Customer not found." };
  const intent = fd.get("intent");
  let message: string;
  if (intent === "disable") {
    await db.user.update({ where: { id: u.id }, data: { isActive: false } });
    await destroyAllSessions(u.id);
    message = "Account disabled and signed out.";
  } else if (intent === "enable") {
    await db.user.update({ where: { id: u.id }, data: { isActive: true } });
    message = "Account enabled. They can sign in again.";
  } else if (intent === "signout") {
    await destroyAllSessions(u.id);
    message = "Signed out on every device.";
  } else {
    return { message: "Unknown action." };
  }
  await logActivity(staff.id, "update", "Customer", u.id, `Customer account ${u.email}: ${message.toLowerCase()}`);
  revalidatePath(`/admin/customers/${u.id}`);
  revalidatePath("/admin/customers");
  return { ok: true, message };
}
