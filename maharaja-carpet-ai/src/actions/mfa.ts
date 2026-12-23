"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { beginSetup, confirmSetup, removeMfa, verifySecondStep } from "@/lib/mfa";
import { newRecoveryCodes } from "@/lib/totp";

export type MfaState = { ok?: boolean; message?: string; codes?: string[] } | null;
const code = (fd: FormData) => String(fd.get("code") ?? "").slice(0, 20);

export async function startMfaSetupAction() {
  const me = await requireStaff();
  // Does nothing while two-step sign-in is on (it is turned off only with a code).
  await beginSetup(me.id);
  revalidatePath("/admin/account");
}

export async function confirmMfaAction(_p: MfaState, fd: FormData): Promise<MfaState> {
  const me = await requireStaff();
  const codes = await confirmSetup(me.id, code(fd));
  if (!codes) return { message: "That code is not correct. Type the six digits your app shows now." };
  await logActivity(me.id, "update", "User", me.id, "Turned on two-step sign-in");
  // No revalidatePath: re-drawing the page would remove the box that shows the recovery codes (they are shown once).
  return { ok: true, codes, message: "Two-step sign-in is on." };
}

export async function newRecoveryCodesAction(_p: MfaState, fd: FormData): Promise<MfaState> {
  const me = await requireStaff();
  if (!(await verifySecondStep(me.id, code(fd), false))) return { message: "Type the six digits your app shows now." };
  const { codes, stored } = newRecoveryCodes();
  await db.staffMfa.update({ where: { userId: me.id }, data: { recoveryCodes: stored } });
  await logActivity(me.id, "update", "User", me.id, "Made new two-step recovery codes");
  return { ok: true, codes, message: "New recovery codes. The old ones no longer work." };
}

export async function disableMfaAction(_p: MfaState, fd: FormData): Promise<MfaState> {
  const me = await requireStaff();
  if (!(await verifySecondStep(me.id, code(fd)))) return { message: "That code is not correct." };
  await removeMfa(me.id);
  await logActivity(me.id, "update", "User", me.id, "Turned off two-step sign-in");
  revalidatePath("/admin/account");
  return { ok: true, message: "Two-step sign-in is off. Your password alone signs you in again." };
}
