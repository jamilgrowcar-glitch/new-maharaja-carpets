import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, checkCode, codeFor, newRecoveryCodes, newSecret, otpauthUri, stepAt, useRecoveryCode } from "@/lib/totp";

// RFC 6238 appendix B: SHA-1 key "12345678901234567890"; the 6-digit code is the last 6 digits of the 8 shown there.
const RFC_KEY = base32Encode(Buffer.from("12345678901234567890"));

describe("one-time codes", () => {
  it("match the published RFC 6238 test values", () => {
    expect(RFC_KEY).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    for (const [seconds, code] of [[59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"], [20000000000, "353130"]] as const) {
      expect(codeFor(RFC_KEY, stepAt(seconds * 1000))).toBe(code);
    }
  });
  it("round-trips base32 and makes 160-bit keys", () => {
    const s = newSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(s))).toBe(s);
    expect(base32Decode(s)).toHaveLength(20);
  });
  it("accepts the code of this step and its neighbours, once, and nothing else", () => {
    const now = 1_766_059_200_000;
    const step = stepAt(now);
    expect(checkCode(RFC_KEY, codeFor(RFC_KEY, step), 0, now)).toBe(step);
    expect(checkCode(RFC_KEY, codeFor(RFC_KEY, step - 1), 0, now)).toBe(step - 1);
    expect(checkCode(RFC_KEY, codeFor(RFC_KEY, step + 1), 0, now)).toBe(step + 1);
    expect(checkCode(RFC_KEY, codeFor(RFC_KEY, step - 2), 0, now)).toBeNull();
    expect(checkCode(RFC_KEY, codeFor(RFC_KEY, step), step, now)).toBeNull();
    expect(checkCode(RFC_KEY, " " + codeFor(RFC_KEY, step).replace(/^(\d{3})/, "$1 "), 0, now)).toBe(step);
    expect(checkCode(RFC_KEY, "12345", 0, now)).toBeNull();
    expect(checkCode(RFC_KEY, "abcdef", 0, now)).toBeNull();
  });
  it("builds the address authenticator apps read", () => {
    expect(otpauthUri("ABC", "owner@shop.in", "New Maharaja Carpets")).toBe("otpauth://totp/New%20Maharaja%20Carpets%3Aowner%40shop.in?secret=ABC&issuer=New%20Maharaja%20Carpets&algorithm=SHA1&digits=6&period=30");
  });
});

describe("recovery codes", () => {
  it("work once each, in any case and spacing, and are stored only as hashes", () => {
    const { codes, stored } = newRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) expect(stored).not.toContain(c.replace("-", ""));
    const left = useRecoveryCode(stored, codes[3].toLowerCase().replace("-", " "));
    expect(left?.split(",")).toHaveLength(7);
    expect(useRecoveryCode(left!, codes[3])).toBeNull();
    expect(useRecoveryCode(stored, "AAAA-AAAA")).toBeNull();
    expect(useRecoveryCode(stored, "")).toBeNull();
    // The digits 0 and 1 typed for the letters O and I still work.
    const storedOI = createHash("sha256").update("OI2OABCD").digest("hex");
    expect(useRecoveryCode(storedOI, "0i20-abcd")).toBe("");
  });
});
