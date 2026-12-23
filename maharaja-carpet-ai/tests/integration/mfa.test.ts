/** Two-step sign-in for staff (AI copy): set-up, sign-in with a code, recovery codes, guessing, and the owner's reset. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanUp, form, jar, outcome } from "./harness";
import { db } from "@/lib/db";
import { createSession, getCurrentStaff, hashPassword } from "@/lib/auth";
import { codeFor, stepAt } from "@/lib/totp";
import { loginAction } from "@/actions/admin-auth";
import { confirmMfaAction, disableMfaAction, newRecoveryCodesAction, startMfaSetupAction } from "@/actions/mfa";
import { resetStaffMfaAction } from "@/actions/admin-staff";

const PASSWORD = "Owner-Password-123";
const ids: Record<string, number> = {};

beforeAll(async () => {
  await db.siteSetting.create({ data: { id: 1, brandName: "Test Shop" } });
  const owner = await db.role.create({ data: { name: "Super Admin", permissions: "*" } });
  const admin = await db.role.create({ data: { name: "Administrator", permissions: "dashboard.view,users.manage" } });
  const sales = await db.role.create({ data: { name: "Sales Staff", permissions: "dashboard.view" } });
  const hash = await hashPassword(PASSWORD);
  for (const [k, role] of [["owner", owner], ["admin", admin], ["sales", sales]] as const) {
    ids[k] = (await db.user.create({ data: { name: k, email: `${k}@test.invalid`, kind: "staff", passwordHash: hash, roles: { create: { roleId: role.id } } } })).id;
  }
});
afterAll(async () => {
  await db.$disconnect();
  await cleanUp();
});

const signedIn = async () => (await getCurrentStaff())?.id;
const as = async (k: string) => {
  jar.clear();
  await createSession(ids[k]);
};
const secretOf = async (k: string) => (await db.staffMfa.findUniqueOrThrow({ where: { userId: ids[k] } })).secret;
/** A code from "the phone", for a step that has not been used yet. */
const phone = async (k: string, offset = 0) => codeFor(await secretOf(k), stepAt() + offset);
const passwordStep = async (k: string) => {
  jar.clear();
  return outcome(async () => loginAction(null, form({ email: `${k}@test.invalid`, password: PASSWORD })));
};

describe("two-step sign-in", () => {
  let recovery: string[] = [];

  it("is off at first, so the password alone signs in", async () => {
    expect((await passwordStep("owner")).to).toBe("/admin");
    expect(await signedIn()).toBe(ids.owner);
  });

  it("is turned on only after a right code from the app, and shows recovery codes once", async () => {
    await as("owner");
    await startMfaSetupAction();
    const row = await db.staffMfa.findUniqueOrThrow({ where: { userId: ids.owner } });
    expect(row.enabledAt).toBeNull();
    // While being set up the password alone still works: a half-done set-up can't lock anyone out.
    expect((await passwordStep("owner")).to).toBe("/admin");
    await as("owner");
    expect((await confirmMfaAction(null, form({ code: "000000" })))?.ok).toBeFalsy();
    const r = await confirmMfaAction(null, form({ code: await phone("owner") }));
    expect(r?.ok).toBe(true);
    recovery = r!.codes!;
    expect(recovery).toHaveLength(8);
    const saved = await db.staffMfa.findUniqueOrThrow({ where: { userId: ids.owner } });
    expect(saved.enabledAt).not.toBeNull();
    for (const c of recovery) expect(saved.recoveryCodes).not.toContain(c);
  });

  it("then asks for a code after the right password, and signs in only with it", async () => {
    const first = await passwordStep("owner");
    expect(first.to).toBeUndefined();
    expect(await signedIn()).toBeUndefined();
    const pass = first.value!.pass!;
    expect(pass).toBeTruthy();
    // The right password is not counted as a failure.
    expect(await db.loginAttempt.count({ where: { email: "owner@test.invalid", succeeded: false } })).toBe(0);
    const wrong = await outcome(async () => loginAction(null, form({ pass, code: "123456" })));
    expect(wrong.value?.error).toMatch(/not correct/);
    expect(wrong.value?.pass).toBe(pass);
    expect(await signedIn()).toBeUndefined();
    const ok = await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 1) })));
    expect(ok.to).toBe("/admin");
    expect(await signedIn()).toBe(ids.owner);
    // The pass works once.
    jar.clear();
    expect((await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 1) })))).value?.error).toMatch(/took too long|already used/);
  });

  it("refuses a code that was already used", async () => {
    const pass = (await passwordStep("owner")).value!.pass!;
    // Step +1 was used above; the current step is older, so it can no longer be used either.
    expect((await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 1) })))).value?.error).toMatch(/not correct/);
    expect((await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 0) })))).value?.error).toMatch(/not correct/);
  });

  it("refuses a wrong password before any code, as before", async () => {
    jar.clear();
    const r = await outcome(async () => loginAction(null, form({ email: "owner@test.invalid", password: "wrong-password-1" })));
    expect(r.value).toEqual({ error: "That email and password combination is not correct." });
  });

  it("accepts each recovery code once", async () => {
    await db.loginAttempt.deleteMany({});
    const pass = (await passwordStep("owner")).value!.pass!;
    expect((await outcome(async () => loginAction(null, form({ pass, code: recovery[0].toLowerCase() })))).to).toBe("/admin");
    const again = (await passwordStep("owner")).value!.pass!;
    expect((await outcome(async () => loginAction(null, form({ pass: again, code: recovery[0] })))).value?.error).toMatch(/not correct/);
    expect((await db.activityLog.findFirstOrThrow({ where: { summary: { contains: "recovery code" } } })).summary).toMatch(/7 left/);
  });

  it("locks out after five wrong codes, like wrong passwords", async () => {
    await db.loginAttempt.deleteMany({});
    const pass = (await passwordStep("owner")).value!.pass!;
    for (let i = 0; i < 5; i++) expect((await outcome(async () => loginAction(null, form({ pass, code: String(100000 + i) })))).value?.error).toMatch(/not correct/);
    expect((await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 2) })))).value?.error).toMatch(/Too many failed attempts/);
    expect(await signedIn()).toBeUndefined();
    await db.loginAttempt.deleteMany({});
  });

  it("an old pass expires", async () => {
    const pass = (await passwordStep("owner")).value!.pass!;
    await db.staffMfa.update({ where: { userId: ids.owner }, data: { pendingUntil: new Date(Date.now() - 1000) } });
    expect((await outcome(async () => loginAction(null, form({ pass, code: await phone("owner", 2) })))).value?.error).toMatch(/took too long/);
  });

  it("makes new recovery codes only with a code from the app", async () => {
    await as("owner");
    expect((await newRecoveryCodesAction(null, form({ code: recovery[1] })))?.ok).toBeFalsy();
    // Refusing it must not use the recovery code up.
    expect((await db.staffMfa.findUniqueOrThrow({ where: { userId: ids.owner } })).recoveryCodes.split(",")).toHaveLength(7);
    // A code newer than the last one used is needed; the clock is moved on by forgetting the last used step.
    await db.staffMfa.update({ where: { userId: ids.owner }, data: { lastStep: 0 } });
    const r = await newRecoveryCodesAction(null, form({ code: await phone("owner") }));
    expect(r?.codes).toHaveLength(8);
    const pass = (await passwordStep("owner")).value!.pass!;
    expect((await outcome(async () => loginAction(null, form({ pass, code: recovery[1] })))).value?.error).toMatch(/not correct/);
    recovery = r!.codes!;
  });

  it("can be reset by an admin for others, but never for someone with more access", async () => {
    // Sales Staff turns it on.
    await as("sales");
    await startMfaSetupAction();
    await confirmMfaAction(null, form({ code: await phone("sales") }));
    await as("admin");
    expect((await resetStaffMfaAction(null, form({ userId: String(ids.owner) })))?.ok).toBeFalsy();
    expect(await db.staffMfa.count({ where: { userId: ids.owner } })).toBe(1);
    const r = await resetStaffMfaAction(null, form({ userId: String(ids.sales) }));
    expect(r?.ok).toBe(true);
    expect(await db.staffMfa.count({ where: { userId: ids.sales } })).toBe(0);
    expect(await db.session.count({ where: { userId: ids.sales } })).toBe(0);
    expect((await passwordStep("sales")).to).toBe("/admin");
    await as("sales");
    expect((await outcome(() => resetStaffMfaAction(null, form({ userId: String(ids.owner) })))).to).toBe("/admin?denied=1");
  });

  it("cannot be turned off by starting set-up again (only with a code)", async () => {
    await as("owner");
    const before = await db.staffMfa.findUniqueOrThrow({ where: { userId: ids.owner } });
    expect(before.enabledAt).not.toBeNull();
    await startMfaSetupAction();
    const after = await db.staffMfa.findUniqueOrThrow({ where: { userId: ids.owner } });
    expect(after).toMatchObject({ enabledAt: before.enabledAt, secret: before.secret, recoveryCodes: before.recoveryCodes });
    expect((await passwordStep("owner")).to).toBeUndefined();
  });

  it("can be turned off by its owner with a recovery code", async () => {
    await as("owner");
    expect((await disableMfaAction(null, form({ code: "000000" })))?.ok).toBeFalsy();
    expect((await disableMfaAction(null, form({ code: recovery[2] })))?.ok).toBe(true);
    expect((await passwordStep("owner")).to).toBe("/admin");
  });
});
