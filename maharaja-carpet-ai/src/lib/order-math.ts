import { gstIncluded, gstOnTop } from "./money";

/**
 * Order arithmetic, all in whole paise. Kept free of database code so it can be tested on its own.
 *
 * - Products priced "including GST": the GST inside the price is worked out and shown.
 * - Products priced "plus GST": GST is added on top.
 * - The delivery charge is set by the store including GST at 18%.
 * - Same state as the business: CGST + SGST (half each). Different state: IGST.
 *   If the business state is not set yet, only the GST total is shown (no split).
 * - A coupon comes off the shown price of each line first; GST is worked out on what is left.
 */

export const DELIVERY_GST_RATE = 18;

export type PricedLine = { unitPricePaise: number; quantity: number; gstRate: number; priceIncludesTax: boolean };
export type TaxType = "intra" | "inter" | "unknown";

/** `discount` = this line's share of a coupon, taken off the price as shown. */
export function lineAmounts(l: PricedLine, discount = 0) {
  const shown = l.unitPricePaise * l.quantity;
  const net = shown - discount;
  if (l.priceIncludesTax) {
    const tax = gstIncluded(net, l.gstRate);
    return { shown, taxable: net - tax, tax, total: net };
  }
  const tax = gstOnTop(net, l.gstRate);
  return { shown, taxable: net, tax, total: net + tax };
}

export function deliveryCharge(subtotalPaise: number, feePaise: number, freeAbovePaise: number | null) {
  if (feePaise <= 0) return 0;
  if (freeAbovePaise != null && subtotalPaise >= freeAbovePaise) return 0;
  return feePaise;
}

export function taxTypeFor(sellerState: string, buyerState: string): TaxType {
  if (!sellerState) return "unknown";
  return sellerState === buyerState ? "intra" : "inter";
}

export function splitTax(tax: number, type: TaxType) {
  if (type === "intra") {
    const cgst = Math.floor(tax / 2);
    return { cgst, sgst: tax - cgst, igst: 0 };
  }
  if (type === "inter") return { cgst: 0, sgst: 0, igst: tax };
  return { cgst: 0, sgst: 0, igst: 0 };
}

export function orderTotals(
  lines: PricedLine[],
  opts: { deliveryFeePaise: number; freeDeliveryAbovePaise: number | null; taxType: TaxType; discounts?: number[]; freeDelivery?: boolean },
) {
  const amounts = lines.map((l, i) => lineAmounts(l, opts.discounts?.[i]));
  const discount = (opts.discounts ?? []).reduce((s, d) => s + d, 0);
  const subtotal = amounts.reduce((s, a) => s + a.shown, 0);
  const goodsTotal = amounts.reduce((s, a) => s + a.total, 0);
  // The free-delivery amount is compared before the discount, so using a coupon can never cost more than not using it.
  const delivery = opts.freeDelivery ? 0 : deliveryCharge(subtotal, opts.deliveryFeePaise, opts.freeDeliveryAbovePaise);
  const deliveryTax = gstIncluded(delivery, DELIVERY_GST_RATE);
  const tax = amounts.reduce((s, a) => s + a.tax, 0) + deliveryTax;
  const taxable = amounts.reduce((s, a) => s + a.taxable, 0) + (delivery - deliveryTax);
  const total = goodsTotal + delivery;
  return { lines: amounts, subtotal, discount, delivery, deliveryTax, taxable, tax, total, ...splitTax(tax, opts.taxType) };
}

/** Indian financial year (April to March) for a date, in India time: "2026-27". */
export function financialYear(date: Date) {
  const parts = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")!.value);
  const month = Number(parts.find((p) => p.type === "month")!.value);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}
function belowThousand(n: number) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? belowHundred(r) : ""].filter(Boolean).join(" ");
}

/** 1234567.5 rupees -> "Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only" */
export function amountInWords(paise: number) {
  const rupees = Math.floor(paise / 100);
  const p = paise % 100;
  const parts: string[] = [];
  let n = rupees;
  const crore = Math.floor(n / 1_00_00_000);
  n %= 1_00_00_000;
  const lakh = Math.floor(n / 1_00_000);
  n %= 1_00_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${crore >= 1000 ? amountInWords(crore * 100).replace(/^Rupees | Only$/g, "") : belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  const words = parts.join(" ") || "Zero";
  return `Rupees ${words}${p ? ` and ${belowHundred(p)} Paise` : ""} Only`;
}
