import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Keeps the whole website private during the staff trial.
 *
 * - SITE_LOCK_PASSWORD (16 characters or more): every page asks for it. Any user name works.
 * - Online without that password the site stays shut, so a forgotten setting never makes it public.
 * - Opening it to everyone is a deliberate step: SITE_PUBLIC="yes" (and no SITE_LOCK_PASSWORD).
 * - On your own computer nothing is locked unless SITE_LOCK_PASSWORD is set.
 *
 * This comes on top of the normal admin sign-in; it never replaces it.
 */
export type LockDecision = "open" | "ask" | "shut";
type Env = Record<string, string | undefined>;

const MIN_LENGTH = 16;
/** Judged by the address, not by a setting of the hosting company that could be missing. */
const OWN_COMPUTER = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const digest = (s: string) => createHash("sha256").update(s, "utf8").digest();

/** The password part of "Authorization: Basic ...", or null. */
function basicPassword(header: string | null) {
  const m = /^Basic ([A-Za-z0-9+/=]{1,400})$/i.exec(header ?? "");
  if (!m) return null;
  const text = Buffer.from(m[1], "base64").toString("utf8");
  const colon = text.indexOf(":");
  return colon < 0 ? null : text.slice(colon + 1);
}

export function siteLock(authorization: string | null, host: string | null, env: Env = process.env): LockDecision {
  const password = env.SITE_LOCK_PASSWORD?.trim() ?? "";
  if (!password) return env.SITE_PUBLIC?.trim() === "yes" || OWN_COMPUTER.test(host ?? "") ? "open" : "shut";
  if (password.length < MIN_LENGTH) return "shut";
  const given = basicPassword(authorization);
  return given !== null && timingSafeEqual(digest(given), digest(password)) ? "open" : "ask";
}
