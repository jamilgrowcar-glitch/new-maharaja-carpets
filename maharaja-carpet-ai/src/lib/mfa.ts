import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { checkCode, newRecoveryCodes, newSecret, useRecoveryCode } from "@/lib/totp";

/** How long the one-time pass between the password step and the code step lasts. */
const PASS_MINUTES = 5;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function mfaEnabled(userId: number) {
  return Boolean((await db.staffMfa.findUnique({ where: { userId }, select: { enabledAt: true } }))?.enabledAt);
}

/**
 * Starts (or restarts) set-up: a new key, not used for sign-in until a code from the app is accepted.
 * Refused (null) while two-step sign-in is on: turning it off needs a code (disableMfaAction), and starting set-up
 * again must not be a way around that.
 */
export async function beginSetup(userId: number) {
  const secret = newSecret();
  const row = await db.staffMfa.findUnique({ where: { userId }, select: { enabledAt: true } });
  if (row?.enabledAt) return null;
  if (!row) {
    try {
      await db.staffMfa.create({ data: { userId, secret } });
      return secret;
    } catch {
      return null; // made at the same moment by another request
    }
  }
  const reset = await db.staffMfa.updateMany({ where: { userId, enabledAt: null }, data: { secret, lastStep: 0, recoveryCodes: "", pendingHash: null, pendingUntil: null } });
  return reset.count === 1 ? secret : null;
}

/** Finishes set-up with a code from the app. Returns the recovery codes (shown once), or null for a wrong code. */
export async function confirmSetup(userId: number, code: string) {
  const row = await db.staffMfa.findUnique({ where: { userId } });
  if (!row || row.enabledAt) return null;
  const step = checkCode(row.secret, code, row.lastStep);
  if (step === null) return null;
  const { codes, stored } = newRecoveryCodes();
  await db.staffMfa.update({ where: { userId }, data: { enabledAt: new Date(), lastStep: step, recoveryCodes: stored } });
  return codes;
}

/**
 * Checks a code from the app, or a recovery code, for a staff member with two-step sign-in on.
 * The accepted step is saved in the same statement that checks it was not used, so the same code can't be used twice
 * even by two requests at once.
 */
export async function verifySecondStep(userId: number, typed: string, allowRecovery = true): Promise<"app" | "recovery" | null> {
  const row = await db.staffMfa.findUnique({ where: { userId } });
  if (!row?.enabledAt) return null;
  const step = checkCode(row.secret, typed, row.lastStep);
  if (step !== null) {
    const saved = await db.staffMfa.updateMany({ where: { userId, lastStep: { lt: step } }, data: { lastStep: step } });
    return saved.count === 1 ? "app" : null;
  }
  if (!allowRecovery) return null;
  const left = useRecoveryCode(row.recoveryCodes, typed);
  if (left === null) return null;
  const saved = await db.staffMfa.updateMany({ where: { userId, recoveryCodes: row.recoveryCodes }, data: { recoveryCodes: left } });
  return saved.count === 1 ? "recovery" : null;
}

export async function recoveryCodesLeft(userId: number) {
  const row = await db.staffMfa.findUnique({ where: { userId }, select: { recoveryCodes: true } });
  return row?.recoveryCodes.split(",").filter(Boolean).length ?? 0;
}

/** After a correct password: a pass for the code step. Only its hash is stored. */
export async function issuePass(userId: number) {
  const pass = randomBytes(24).toString("base64url");
  await db.staffMfa.update({ where: { userId }, data: { pendingHash: sha(pass), pendingUntil: new Date(Date.now() + PASS_MINUTES * 60_000) } });
  return pass;
}

/** Who a pass belongs to, if it is still valid. */
export async function holderOfPass(pass: string) {
  if (!pass || pass.length > 100) return null;
  const row = await db.staffMfa.findUnique({ where: { pendingHash: sha(pass) }, include: { user: { select: { id: true, email: true, isActive: true, kind: true } } } });
  if (!row?.enabledAt || !row.pendingUntil || row.pendingUntil < new Date() || !row.user.isActive || row.user.kind !== "staff") return null;
  return row.user;
}

export async function endPass(userId: number) {
  await db.staffMfa.updateMany({ where: { userId }, data: { pendingHash: null, pendingUntil: null } });
}

/** Turns two-step sign-in off (by the person, or by an admin for someone who lost their phone). */
export async function removeMfa(userId: number) {
  await db.staffMfa.deleteMany({ where: { userId } });
}
