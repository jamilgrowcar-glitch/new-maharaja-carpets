/**
 * The quotation form: what it holds (as typed) and how it is checked. Used by the browser for live
 * totals and by the server before saving, so both always agree. No database code.
 */
import { z } from "zod";
import { addDays, isYmd } from "@/lib/booking-dates";
import { isGstin, isIndianState, isPincode, stateCode } from "@/lib/india";
import { rupeesToPaise } from "@/lib/money";
import { quotationTotals, taxTypeOf, type PriceMode } from "./calc";

// The Content-Security-Policy forbids code made from text; without this zod tries it once and the browser logs a warning.
z.config({ jitless: true });

export const MAX_ITEMS = 500;
/** ₹1,000 crore, in paise */
const MAX_MONEY = 1_000_00_00_000_00;

const t = (max: number) => z.string().max(max, `Use at most ${max} characters`).default("");
const id = z.number().int().positive().nullable().default(null);

export const itemSchema = z.object({
  /** Only for the screen, to keep rows apart */
  key: z.string().max(40).default(""),
  catalogItemId: id,
  groupName: t(120),
  name: t(200),
  description: t(2000),
  kind: z.enum(["goods", "service"]).default("goods"),
  hsnSac: t(12),
  unit: t(30),
  quantity: t(20),
  rate: t(20),
  discount: t(10),
  gstRate: t(10),
});
export const chargeSchema = z.object({ key: z.string().max(40).default(""), label: t(100), amount: t(20), gstRate: t(10) });

const customerShape = {
  name: t(200), contactPerson: t(120), phone: t(40), email: t(200), gstin: t(20),
  billAddress: t(500), billCity: t(100), billState: t(60), billPincode: t(10),
  shipSame: z.boolean().default(true), shipAddress: t(500), shipCity: t(100), shipState: t(60), shipPincode: t(10),
};
export const customerSchema = z.object(customerShape);
export type CustomerState = z.infer<typeof customerSchema>;

export const editorSchema = z.object({
  contactId: id,
  /** A website account picked as the customer */
  websiteUserId: id,
  saveCustomer: z.boolean().default(true),
  customer: customerSchema,
  customerRef: t(100),
  date: t(10),
  validUntil: t(10),
  subject: t(250),
  reference: t(100),
  preparedBy: t(120),
  intro: t(2000),
  gstTerms: t(1000), deliveryTerms: t(1000), paymentTerms: t(1000), installationTerms: t(1000), otherTerms: t(4000),
  internalNote: t(2000),
  priceMode: z.enum(["exclusive", "inclusive"]).default("exclusive"),
  taxMode: z.enum(["auto", "intra", "inter"]).default("auto"),
  discountKind: z.enum(["percent", "amount"]).default("percent"),
  discountValue: t(20),
  charges: z.array(chargeSchema).max(20).default([]),
  items: z.array(itemSchema).max(MAX_ITEMS, `A quotation can have up to ${MAX_ITEMS} items`).default([]),
  showItemGst: z.boolean().default(true),
  showBank: z.boolean().default(false),
  roundOff: z.boolean().default(true),
});
export type EditorState = z.infer<typeof editorSchema>;
export type EditorItem = z.infer<typeof itemSchema>;
export type EditorCharge = z.infer<typeof chargeSchema>;

export const emptyCustomer = (state = ""): CustomerState => ({
  name: "", contactPerson: "", phone: "", email: "", gstin: "", billAddress: "", billCity: "", billState: state, billPincode: "",
  shipSame: true, shipAddress: "", shipCity: "", shipState: "", shipPincode: "",
});

export type Errors = Record<string, string>;

const number = (s: string) => {
  const v = s.replace(/[,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null;
};
/** "18" or "18%" → 18. "" → null (not chosen yet). undefined → wrong. */
export function readGst(s: string): number | null | undefined {
  const v = s.replace(/[%\s]/g, "");
  if (v === "") return null;
  const n = number(v);
  return n == null || n > 100 || Math.round(n * 100) / 100 !== n ? undefined : n;
}

/** Landline or mobile: 8 to 15 digits. Several numbers can be separated with / or a comma. */
export const isPhone = (s: string) => s.split(/[/,]/).every((p) => /^\+?[\d\s()-]+$/.test(p.trim()) && /^\d{8,15}$/.test(p.replace(/\D/g, "")));
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
export const isEmail = (s: string) => EMAIL.test(s);

/** Checks and tidies customer details. Error keys start with `prefix`. */
export function readCustomer(c: CustomerState, errors: Errors = {}, prefix = "") {
  const v = Object.fromEntries(Object.entries(c).map(([k, x]) => [k, typeof x === "string" ? x.replace(/\r\n?/g, "\n").trim() : x])) as CustomerState;
  v.gstin = v.gstin.replace(/\s/g, "").toUpperCase();
  const bad = (k: string, m: string) => void (errors[prefix + k] ??= m);
  if (!v.name) bad("name", "Enter the customer or company name");
  if (v.phone && !isPhone(v.phone)) bad("phone", "Enter a phone number, e.g. 98765 43210");
  if (v.email && !isEmail(v.email)) bad("email", "Enter a complete email address");
  if (!isIndianState(v.billState)) bad("billState", "Choose the state. GST depends on it.");
  if (v.billPincode && !isPincode(v.billPincode)) bad("billPincode", "A PIN code has 6 digits");
  if (v.gstin) {
    if (!isGstin(v.gstin)) bad("gstin", "This is not a valid GSTIN (15 characters)");
    else if (isIndianState(v.billState) && v.gstin.slice(0, 2) !== stateCode(v.billState)) bad("gstin", `This GSTIN is from another state than ${v.billState}`);
  }
  if (v.shipSame) Object.assign(v, { shipAddress: "", shipCity: "", shipState: "", shipPincode: "" });
  else {
    if (!v.shipAddress) bad("shipAddress", "Enter the delivery address, or tick “Same as billing address”");
    if (!isIndianState(v.shipState)) bad("shipState", "Choose the state. GST depends on it.");
    if (v.shipPincode && !isPincode(v.shipPincode)) bad("shipPincode", "A PIN code has 6 digits");
  }
  return v;
}

export type ParsedItem = {
  catalogItemId: number | null; groupName: string; name: string; description: string; kind: "goods" | "service"; hsnSac: string; unit: string;
  quantity: number; ratePaise: number | null; discountPercent: number; gstRate: number | null;
};
export type ParsedCharge = { label: string; amountPaise: number; gstRate: number | null };

/** Only the money part: items, charges and discount. Wrong values count as 0 so the totals keep showing while typing. */
export function readMoney(s: Pick<EditorState, "items" | "charges" | "discountKind" | "discountValue">) {
  const errors: Errors = {};
  const money = (v: string, key: string) => {
    if (!v.trim()) return null;
    const p = rupeesToPaise(v);
    if (p == null || p > MAX_MONEY) errors[key] = "Enter an amount in rupees, e.g. 1250 or 1250.50";
    return p != null && p <= MAX_MONEY ? p : 0;
  };
  const gst = (v: string, key: string) => {
    const g = readGst(v);
    if (g === undefined) errors[key] = "Enter a GST rate from 0 to 100";
    return g ?? null;
  };
  const items: ParsedItem[] = s.items.map((it, i) => {
    const at = `items.${i}.`;
    const name = it.name.trim();
    if (!name) errors[at + "name"] = "Enter the product or service";
    const q = number(it.quantity);
    if (q == null || q <= 0 || q > 1_00_00_000) errors[at + "quantity"] = "Enter a quantity above 0";
    const d = it.discount.trim() ? number(it.discount.replace("%", "")) : 0;
    if (d == null || d > 100) errors[at + "discount"] = "0 to 100";
    return {
      catalogItemId: it.catalogItemId, groupName: it.groupName.trim(), name, description: it.description.replace(/\r\n?/g, "\n").trim(), kind: it.kind,
      hsnSac: it.hsnSac.replace(/\s/g, ""), unit: it.unit.trim() || "piece",
      quantity: q != null && q <= 1_00_00_000 ? Math.round(q * 1000) / 1000 : 0,
      ratePaise: money(it.rate, at + "rate"),
      discountPercent: d != null && d <= 100 ? Math.round(d * 100) / 100 : 0,
      gstRate: gst(it.gstRate, at + "gstRate"),
    };
  });
  const charges: ParsedCharge[] = [];
  s.charges.forEach((c, i) => {
    if (!c.label.trim() && !c.amount.trim()) return;
    if (!c.label.trim()) errors[`charges.${i}.label`] = "Enter what the charge is for";
    const amountPaise = money(c.amount, `charges.${i}.amount`);
    if (amountPaise == null) errors[`charges.${i}.amount`] = "Enter the amount, or remove this charge";
    charges.push({ label: c.label.trim(), amountPaise: amountPaise ?? 0, gstRate: gst(c.gstRate, `charges.${i}.gstRate`) });
  });
  let discountPercent = 0;
  let discountFixedPaise = 0;
  if (s.discountValue.trim()) {
    if (s.discountKind === "percent") {
      const d = number(s.discountValue.replace("%", ""));
      if (d == null || d > 100) errors.discountValue = "Enter a percentage from 0 to 100";
      else discountPercent = Math.round(d * 100) / 100;
    } else discountFixedPaise = money(s.discountValue, "discountValue") ?? 0;
  }
  return { items, charges, discountPercent, discountFixedPaise, errors };
}

export type Money = Omit<ReturnType<typeof readMoney>, "errors">;

export function moneyTotals(m: Money, o: { priceMode: PriceMode; taxType: "intra" | "inter"; roundOff: boolean }) {
  return quotationTotals({
    lines: m.items.map((i) => ({ quantity: i.quantity, ratePaise: i.ratePaise ?? 0, discountPercent: i.discountPercent, gstRate: i.gstRate ?? 0 })),
    charges: m.charges.map((c) => ({ amountPaise: c.amountPaise, gstRate: c.gstRate ?? 0 })),
    discountPercent: m.discountPercent,
    discountFixedPaise: m.discountFixedPaise,
    ...o,
  });
}

/** The whole form, checked. Blank prices and GST rates are allowed in a draft; `missingForFinal` lists them later. */
export function readEditor(s: EditorState, sellerState: string) {
  const { errors, ...money } = readMoney(s);
  const customer = readCustomer(s.customer, errors, "customer.");
  if (!isYmd(s.date)) errors.date = "Enter a real date";
  if (!isYmd(s.validUntil)) errors.validUntil = "Enter a real date";
  else if (isYmd(s.date) && s.validUntil < s.date) errors.validUntil = "This is before the quotation date";
  else if (isYmd(s.date) && s.validUntil > addDays(s.date, 730)) errors.validUntil = "Use a date within two years";
  const taxType = taxTypeOf(s.taxMode, sellerState, customer.billState, customer.shipSame, customer.shipState);
  const totals = moneyTotals(money, { priceMode: s.priceMode, taxType, roundOff: s.roundOff });
  if (totals.total > MAX_MONEY) errors.total = "The total is too large";
  const subtotalNet = totals.subtotal - totals.lines.reduce((x, l) => x + l.ownDiscount, 0);
  if (money.discountFixedPaise > subtotalNet) errors.discountValue = "The discount is larger than the items";
  return { ...money, customer, taxType, totals, errors };
}

/** What still has to be filled in before a quotation can be finalised. */
export function missingForFinal(q: { items: { name: string; ratePaise: number | null; gstRate: number | null }[]; charges: ParsedCharge[] }) {
  const out: string[] = [];
  if (!q.items.length) out.push("Add at least one item.");
  const names = (f: (i: (typeof q.items)[number]) => boolean) => q.items.flatMap((i, n) => (f(i) ? [`${n + 1}. ${i.name}`] : []));
  const noRate = names((i) => i.ratePaise == null);
  const noGst = [...names((i) => i.gstRate == null), ...q.charges.filter((c) => c.gstRate == null).map((c) => c.label)];
  if (noRate.length) out.push(`Enter the unit price for: ${noRate.join(", ")}.`);
  if (noGst.length) out.push(`Choose the GST rate for: ${noGst.join(", ")}.`);
  return out;
}

/** The part of the form that a template keeps. */
export const templateSchema = editorSchema.pick({
  subject: true, intro: true, gstTerms: true, deliveryTerms: true, paymentTerms: true, installationTerms: true, otherTerms: true,
  priceMode: true, discountKind: true, discountValue: true, charges: true, items: true, showItemGst: true, showBank: true, roundOff: true,
});
export type TemplateState = z.infer<typeof templateSchema>;
export const toTemplate = (s: EditorState): TemplateState => templateSchema.parse(s);

export function parseCharges(json: string): ParsedCharge[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((c) => c && typeof c.label === "string" && typeof c.amountPaise === "number") : [];
  } catch {
    return [];
  }
}

/** Characters the PDF's built-in fonts can't draw, e.g. Hindi or Bengali letters. They would print as "?". */
export function unprintable(...texts: string[]) {
  const bad = texts.join(" ").replace(/[₹‘’“”–—…•€™\u2010\u2011\u2212\u2009\u202F\u200B-\u200D\uFE0F]/g, "").match(/[^\x20-\x7E\xA0-\xFF\s]/gu);
  return [...new Set(bad ?? [])].slice(0, 8).join(" ");
}
