/**
 * Checks on what the assistant says before it reaches a customer. Pure functions: no database, no network.
 *
 * - languageOf: English, Hindi or Bengali, from the script the customer writes in.
 * - wantsHuman: words that hand a chat to a person at once (complaints, refunds, "talk to a person").
 * - ungroundedAmounts: every rupee amount in a reply must appear in the shop data the agent looked up in that same
 *   run. A reply with an amount from anywhere else (a guess, an old price, a "discount") is never sent on its own.
 */

export type Lang = "en" | "hi" | "bn";
export const LANG_LABEL: Record<Lang, string> = { en: "English", hi: "Hindi", bn: "Bengali" };

export function languageOf(text: string): Lang {
  let bn = 0;
  let hi = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x0980 && c <= 0x09ff) bn++;
    else if (c >= 0x0900 && c <= 0x097f) hi++;
  }
  if (!bn && !hi) return "en";
  return bn >= hi ? "bn" : "hi";
}

/** Always hand over on these, whatever the settings say (English, Hindi, Bengali). */
const ALWAYS = ["complaint", "refund", "legal", "consumer court", "police", "शिकायत", "रिफंड", "पैसे वापस", "অভিযোগ", "রিফান্ড", "টাকা ফেরত"];

export function wantsHuman(text: string, keywords: string) {
  const t = text.toLowerCase();
  const words = [...ALWAYS, ...keywords.split(",").map((k) => k.trim().toLowerCase())].filter(Boolean);
  return words.find((w) => (/^[a-z ]+$/.test(w) ? new RegExp(`\\b${w}\\b`).test(t) : t.includes(w))) ?? null;
}

const AMOUNT = /(?:₹|rs\.?|inr|rupees?|रु\.?|रुपये|টাকা)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:\/-|rupees?|rs\.?|inr|रुपये|টাকা)/giu;

/** Every rupee amount written in the text, in paise. "₹1,299.50" → 129950. Bare numbers (sizes, dates) are ignored. */
export function amountsIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const raw = (m[1] ?? m[2] ?? "").replaceAll(",", "");
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) out.push(Math.round(n * 100));
  }
  return out;
}

/** Amounts in the reply that are not in any of the looked-up data. Empty = every amount is backed by shop data. */
export function ungroundedAmounts(reply: string, evidence: string[]) {
  const known = new Set(evidence.flatMap(amountsIn));
  return [...new Set(amountsIn(reply))].filter((p) => !known.has(p));
}

/** WhatsApp allows a free-text message only within 24 hours of the customer's last message. */
export const WINDOW_MS = 24 * 60 * 60 * 1000;
export const insideWindow = (lastInboundAt: Date | null, now = new Date()) => !!lastInboundAt && now.getTime() - lastInboundAt.getTime() < WINDOW_MS;

/** Digits only, Indian numbers with country code: "098300 41961" → "919830041961". */
export function waNumber(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d;
}
