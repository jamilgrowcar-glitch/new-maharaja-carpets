/** Protection against password guessing, floods, old reset links, hidden photo data and temporary passwords. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { cleanUp, form, jar, outcome, tmp } from "./harness";

const later: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void later.push(fn) }));

import { db } from "@/lib/db";
import { createSession, getCurrentStaff, hashPassword, loginSucceeded, startLogin, takeTurn } from "@/lib/auth";
import { saveProductImage } from "@/lib/uploads";
import { requestPasswordResetAction, resetPasswordAction } from "@/actions/account";
import { beginRazorpayPaymentAction, confirmRazorpayPaymentAction, reportRazorpayFailureAction } from "@/actions/checkout";

afterAll(async () => {
  await db.$disconnect();
  await cleanUp();
});

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

describe("password guessing", () => {
  it("checks only five of sixty tries sent at the same moment", async () => {
    const r = await Promise.all(Array.from({ length: 60 }, () => startLogin("staff", "burst@test.invalid", "1.1.1.1")));
    expect(r.filter((x) => x !== null)).toHaveLength(5);
  });

  it("does not lock the owner out when a stranger types wrong passwords", async () => {
    for (let i = 0; i < 9; i++) await startLogin("staff", "owner@test.invalid", "2.2.2.2");
    for (let i = 0; i < 9; i++) await startLogin("customer", "owner@test.invalid", "3.3.3.3");
    expect(await startLogin("staff", "owner@test.invalid", "2.2.2.2")).toBeNull();
    expect(await startLogin("staff", "owner@test.invalid", "3.3.3.3")).not.toBeNull();
    expect(await startLogin("staff", "owner@test.invalid", "4.4.4.4")).not.toBeNull();
  });

  it("stops an attack from many connections, but not a connection that signed in before", async () => {
    await loginSucceeded((await startLogin("staff", "many@test.invalid", "5.5.5.5"))!);
    for (let i = 0; i < 30; i++) expect(await startLogin("staff", "many@test.invalid", `6.0.0.${i}`)).not.toBeNull();
    expect(await startLogin("staff", "many@test.invalid", "6.0.1.1")).toBeNull();
    expect(await startLogin("staff", "many@test.invalid", "5.5.5.5")).not.toBeNull();
  });

  it("stops one connection that tries many accounts", async () => {
    for (let i = 0; i < 20; i++) expect(await startLogin("customer", `c${i}@test.invalid`, "7.7.7.7")).not.toBeNull();
    expect(await startLogin("customer", "c99@test.invalid", "7.7.7.7")).toBeNull();
  });

  it("lets someone in again after 15 minutes", async () => {
    for (let i = 0; i < 6; i++) await startLogin("staff", "late@test.invalid", "8.8.8.8");
    await db.loginAttempt.updateMany({ where: { email: "late@test.invalid" }, data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
    expect(await startLogin("staff", "late@test.invalid", "8.8.8.8")).not.toBeNull();
  });
});

it("gives each connection ten turns an hour, also at the same moment, and failed ones back", async () => {
  const r = await Promise.all(Array.from({ length: 30 }, () => takeTurn("order", "9.9.9.9")));
  const ok = r.filter((x) => x !== null);
  expect(ok).toHaveLength(10);
  expect(await takeTurn("order", "9.9.9.8")).not.toBeNull();
  await ok[0]!.giveBack();
  expect(await takeTurn("order", "9.9.9.9")).not.toBeNull();
  expect(await takeTurn("order", "9.9.9.9")).toBeNull();
});

describe("password reset links", () => {
  let userId: number;
  beforeAll(async () => {
    userId = (await db.user.create({ data: { name: "Reset", email: "reset@test.invalid", phone: "", kind: "customer", passwordHash: await hashPassword("Old-password-1") } })).id;
  });
  const link = (t: string) => db.passwordReset.create({ data: { tokenHash: sha(t), userId, expiresAt: new Date(Date.now() + 3600_000) } });
  const use = (token: string) => outcome(() => resetPasswordAction(null, form({ token, password: "New-password-2" })));

  it("work once, and using one cancels the others", async () => {
    await link("one");
    await link("two");
    const r = await Promise.all([use("one"), use("one")]);
    expect(r.filter((x) => x.to === "/account?password=reset")).toHaveLength(1);
    expect((await use("two")).value?.message).toMatch(/expired or was already used/);
  });
});

it("removes hidden data such as the location from product photos", async () => {
  const jpg = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#888" } })
    .jpeg()
    .withExif({ IFD0: { Make: "SecretPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "22/1 33/1 0/1" } })
    .toBuffer();
  expect(jpg.includes("SecretPhone")).toBe(true);
  const url = await saveProductImage(new File([new Uint8Array(jpg)], "a.jpg", { type: "image/jpeg" }));
  const saved = readFileSync(path.join(tmp, "public", url));
  expect(saved.includes("SecretPhone")).toBe(false);
  expect((await sharp(saved).metadata()).exif).toBeUndefined();
});

it("allows nothing until a temporary password is replaced", async () => {
  const role = await db.role.create({ data: { name: "All", permissions: "*" } });
  const u = await db.user.create({ data: { name: "Temp", email: "temp@test.invalid", phone: "", kind: "staff", passwordHash: "x", mustChangePassword: true, roles: { create: { roleId: role.id } } } });
  jar.clear();
  await createSession(u.id);
  const staff = await getCurrentStaff();
  expect(staff?.mustChangePassword).toBe(true);
  expect([...staff!.permissions]).toEqual([]);
});

describe("asking for a password reset", () => {
  const ask = (email: string) => requestPasswordResetAction(null, form({ email }));
  it("answers before anything is looked up, the same for known and unknown addresses, and only so often", async () => {
    await db.user.create({ data: { name: "Known", email: "known@test.invalid", phone: "", kind: "customer", passwordHash: "x" } });
    const before = await db.passwordReset.count();
    const [known, unknown] = [await ask("known@test.invalid"), await ask("nobody@test.invalid")];
    expect(known).toEqual(unknown);
    expect(await db.passwordReset.count()).toBe(before);
    for (const f of later.splice(0)) await f();
    expect(await db.passwordReset.count()).toBe(before + 1);
    for (let i = 0; i < 8; i++) expect((await ask("known@test.invalid"))?.ok).toBe(true);
    expect(await ask("known@test.invalid")).toMatchObject({ message: expect.stringMatching(/Too many requests/) });
    expect(later).toHaveLength(8);
    for (const f of later.splice(0)) await f();
    // At most three working links an hour for one person.
    expect(await db.passwordReset.count()).toBe(before + 3);
  });
});

it("payment calls with made-up values are refused, never an error", async () => {
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "made-up-secret");
  for (const bad of [null, undefined, 5, {}, { contains: "" }, [], "x".repeat(5000)]) {
    expect(await beginRazorpayPaymentAction(bad as never, "t")).toMatchObject({ ok: false });
    expect(await beginRazorpayPaymentAction("N1", bad as never)).toMatchObject({ ok: false });
    expect(await confirmRazorpayPaymentAction(bad as never)).toMatchObject({ ok: false });
    expect(await confirmRazorpayPaymentAction({ number: "N1", token: "t", orderId: bad, paymentId: "p", signature: "s" } as never)).toMatchObject({ ok: false });
    expect(await reportRazorpayFailureAction({ number: "N1", token: "t", orderId: bad, reason: "" } as never)).toBeUndefined();
  }
  vi.unstubAllEnvs();
});
