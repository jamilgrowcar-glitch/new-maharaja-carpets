/**
 * Checks on what the assistant says before it reaches a customer. Pure functions: no database, no network.
 *
 * - languageOf: English, Hindi or Bengali, from the script the customer writes in.
 * - wantsHuman: words that hand a chat to a person at once (complaints, refunds, "talk to a person").
 * - ungroundedAmounts: every price in a reply must appear in the shop data the agent looked up in that same run. A
 *   reply with a price from anywhere else (a guess, an old price, a "discount") waits for approval.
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

const N = String.raw`([0-9][0-9,]*(?:\.[0-9]{1,2})?)(?![0-9])`;
/**
 * Numbers written as prices without a rupee sign: "costs 1299", "price: 55", "1299 per sq ft", "15000 each".
 * Erring on the safe side: a number caught here that is not a price only means the reply waits for approval.
 */
const PRICED = new RegExp(
  String.raw`(?:price[sd]?|cost[s]?|rate[s]?|total|charge[sd]?|fee[s]?|amount|mrp|budget|कीमत|दाम|मूल्य|दर|দাম|মূল্য|খরচ)\s*(?:is|are|of|:|=|-|at|from|will be|would be|comes to|है|হবে)?\s*(?:about|around|approx\.?|approximately|just|only|लगभग|প্রায়)?\s*${N}|${N}\s*(?:per|each|\/|प्रति|প্রতি)\s*(?:sq|square|ft|feet|foot|metre|meter|mtr|m(?![\p{L}])|piece|pc|unit|roll|rug|carpet|hour|visit|room|वर्ग|স্কয়ার|বর্গ)`,
  "giu",
);

const toPaise = (raw: string | undefined) => {
  const n = Number((raw ?? "").replaceAll(",", ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
};

/**
 * Every rupee amount written in the text, in paise. "₹1,299.50" → 129950. Other numbers (sizes, dates) are ignored,
 * unless `pricedNumbers` is set: then numbers written as prices ("1299 per sq ft", "costs 1299") count too.
 */
export function amountsIn(text: string, pricedNumbers = false): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const p = toPaise(m[1] ?? m[2]);
    if (p) out.push(p);
  }
  if (pricedNumbers) {
    for (const m of text.matchAll(PRICED)) {
      const p = toPaise(m[1] ?? m[2]);
      if (p) out.push(p);
    }
  }
  return out;
}

/** Hindi and Bengali digits as 0-9: "₹१,२९९" and "₹১,২৯৯" → "₹1,299". */
const plainDigits = (t: string) => t.replace(/[\u0966-\u096f\u09e6-\u09ef]/g, (d) => String((d.codePointAt(0)! - 0x0966) % 0x80));

const PHONE = /\+?[0-9][0-9 -]{8,}[0-9]/g;
/** Numbers with a word for a thousand or more: "15 thousand", "1.5 lakh", "15k". */
const ROUND = /([0-9]+(?:\.[0-9]+)?)\s*(k(?![\p{L}])|thousand|lakhs?|lacs?|हज़ार|हजार|लाख|হাজার|লাখ|লক্ষ)/giu;
const SIZE_AFTER = /^\s*(?:x|×|sq|square|ft|feet|foot|inch|cm|mm|m(?![\p{L}])|met(?:re|er)|gsm|वर्ग|फुट|বর্গ|স্কয়ার|ফুট)/iu;
/** From here up, a number needs a reason to be in a reply: smaller ones are mostly counts, dates and times. */
const LARGE = 100;

/**
 * Amounts in the reply, in paise, that the looked-up shop data does not back. Empty = safe to send on its own.
 * The reply is read strictly:
 *  - amounts with ₹ and numbers written as prices must match a ₹ amount in the data;
 *  - any other number of 100 or more must at least appear in the data, unless it is a size ("120 sq ft") or a phone
 *    number that is in the data.
 * Not caught: a price written only in words ("fifteen thousand"), or a bare number under 100 with no price word near it.
 */
export function ungroundedAmounts(reply: string, evidence: string[]) {
  const data = evidence.map(plainDigits).join("\n");
  const dataDigits = data.replace(/[ -]/g, "");
  const text = plainDigits(reply).replace(PHONE, (n) => (dataDigits.includes(n.replace(/\D/g, "").slice(-10)) ? " " : n));

  const amounts = new Set(amountsIn(data));
  const numbers = new Set([...data.matchAll(/[0-9][0-9,]*(?:\.[0-9]+)?/g)].map((m) => toPaise(m[0])));
  const bad = new Set(amountsIn(text, true).filter((p) => !amounts.has(p)));
  for (const m of text.matchAll(ROUND)) {
    const p = Math.round(Number(m[1]) * (/^(?:l|लाख|লাখ|লক্ষ)/iu.test(m[2]) ? 100_000 : 1000) * 100);
    if (!amounts.has(p)) bad.add(p);
  }
  for (const m of text.matchAll(/[0-9][0-9,]*(?:\.[0-9]+)?/g)) {
    const p = toPaise(m[0]);
    if (p === null || p < LARGE * 100 || numbers.has(p) || SIZE_AFTER.test(text.slice(m.index + m[0].length))) continue;
    bad.add(p);
  }
  return [...bad];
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
