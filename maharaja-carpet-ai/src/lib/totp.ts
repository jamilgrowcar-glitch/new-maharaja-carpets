import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Time-based one-time codes (RFC 6238, as used by Google Authenticator, Microsoft Authenticator and others):
 * SHA-1, 6 digits, a new code every 30 seconds. Pure functions, no database.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;

export function base32Encode(bytes: Uint8Array) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string) {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("Not a base32 key");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new 160-bit key, as the RFC recommends for SHA-1. */
export const newSecret = () => base32Encode(randomBytes(20));

export const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / STEP_SECONDS);

/** The 6-digit code for one 30-second step (RFC 4226 dynamic truncation). */
export function codeFor(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const n = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/**
 * Checks a typed code against the current step and one step either side (phone clocks drift).
 * A step at or before `lastStep` was already used and is refused, so a code works only once.
 * Returns the matched step, or null.
 */
export function checkCode(secret: string, typed: string, lastStep: number, now = Date.now()): number | null {
  const code = typed.replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const current = stepAt(now);
  for (const step of [current - 1, current, current + 1]) {
    if (step <= lastStep) continue;
    if (timingSafeEqual(Buffer.from(codeFor(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}

/** The address an authenticator app reads from the QR code. */
export const otpauthUri = (secret: string, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;

// ── Recovery codes ────────────────────────────────────────────

/** Recovery codes have no 0 or 1, so a typed 0 or 1 can only mean the letter O or I. */
const tidy = (code: string) => code.toUpperCase().replace(/[\s-]/g, "").replace(/0/g, "O").replace(/1/g, "I");
const hash = (code: string) => createHash("sha256").update(tidy(code)).digest("hex");

/** Eight single-use codes like "K7QD-M2XP". Only their hashes are stored. */
export function newRecoveryCodes() {
  const codes = Array.from({ length: 8 }, () => {
    const s = base32Encode(randomBytes(5)).slice(0, 8);
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
  return { codes, stored: codes.map(hash).join(",") };
}

/** Returns the stored list without the used code, or null when the code is not one of them. */
export function useRecoveryCode(stored: string, typed: string): string | null {
  const h = hash(typed);
  const list = stored.split(",").filter(Boolean);
  if (!/^[A-Z2-7]{8}$/.test(tidy(typed)) || !list.includes(h)) return null;
  return list.filter((x) => x !== h).join(",");
}
