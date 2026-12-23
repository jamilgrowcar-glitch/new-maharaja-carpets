/**
 * Arithmetic for quotations prepared by staff. All money is whole paise. No database code, so the
 * same file gives the live totals in the browser and the saved totals on the server.
 *
 *   amount  = quantity × unit price
 *   net     = amount − line discount − this line's share of the discount on all items
 *   GST     = net × rate ÷ 100              (prices without GST)
 *   GST     = net × rate ÷ (100 + rate)     (prices that already contain GST)
 *   total   = items + charges + GST, then rounded to the rupee if wanted
 *
 * GST is worked out after the discount, line by line. With CGST + SGST both halves are always equal.
 */

export type TaxType = "intra" | "inter";
export type PriceMode = "exclusive" | "inclusive";

export type CalcLine = { quantity: number; ratePaise: number; discountPercent: number; gstRate: number };
export type CalcCharge = { amountPaise: number; gstRate: number };
export type CalcInput = {
  lines: CalcLine[];
  charges: CalcCharge[];
  discountPercent: number;
  discountFixedPaise: number;
  priceMode: PriceMode;
  taxType: TaxType;
  roundOff: boolean;
};

/** a × b ÷ c, rounded half up, without losing a paisa on large amounts. All whole numbers, none negative. */
function mulDiv(a: number, b: number, c: number) {
  const C = BigInt(c);
  return Number((BigInt(a) * BigInt(b) * BigInt(2) + C) / (C * BigInt(2)));
}
const hundredths = (n: number) => Math.round(n * 100);

function taxOn(net: number, rate: number, mode: PriceMode, type: TaxType) {
  const r = hundredths(rate);
  const base = mode === "inclusive" ? 10_000 + r : 10_000;
  const half = type === "intra" ? mulDiv(net, r, base * 2) : 0;
  const igst = type === "inter" ? mulDiv(net, r, base) : 0;
  const tax = half * 2 + igst;
  const taxable = mode === "inclusive" ? net - tax : net;
  return { taxable, cgst: half, sgst: half, igst, tax, total: taxable + tax };
}

/** Splits an amount over lines by their size. The shares always add up exactly. */
export function spread(amount: number, weights: number[]) {
  const sum = weights.reduce((s, w) => s + w, 0);
  if (sum <= 0) return weights.map(() => 0);
  let seen = 0;
  let given = 0;
  return weights.map((w) => {
    seen += w;
    const upTo = mulDiv(amount, seen, sum);
    const share = upTo - given;
    given = upTo;
    return share;
  });
}

export type RateGroup = { rate: number; taxable: number; cgst: number; sgst: number; igst: number };

export function quotationTotals(i: CalcInput) {
  const raw = i.lines.map((l) => {
    const amount = mulDiv(Math.round(l.quantity * 1000), l.ratePaise, 1000);
    return { amount, own: mulDiv(amount, hundredths(l.discountPercent), 10_000) };
  });
  const nets = raw.map((r) => r.amount - r.own);
  const beforeOverall = nets.reduce((s, n) => s + n, 0);
  const overall = Math.min(beforeOverall, i.discountPercent > 0 ? mulDiv(beforeOverall, hundredths(i.discountPercent), 10_000) : i.discountFixedPaise);
  const shares = spread(overall, nets);

  const groups = new Map<number, RateGroup>();
  const add = (rate: number, t: ReturnType<typeof taxOn>) => {
    const g = groups.get(rate) ?? { rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    g.taxable += t.taxable;
    g.cgst += t.cgst;
    g.sgst += t.sgst;
    g.igst += t.igst;
    groups.set(rate, g);
  };
  const lines = i.lines.map((l, n) => {
    const t = taxOn(nets[n] - shares[n], l.gstRate, i.priceMode, i.taxType);
    add(l.gstRate, t);
    return { amount: raw[n].amount, ownDiscount: raw[n].own, discount: raw[n].own + shares[n], ...t };
  });
  const charges = i.charges.map((c) => {
    const t = taxOn(c.amountPaise, c.gstRate, i.priceMode, i.taxType);
    add(c.gstRate, t);
    return { amount: c.amountPaise, ...t };
  });

  const all = [...lines, ...charges];
  const sum = (k: "taxable" | "cgst" | "sgst" | "igst" | "tax" | "total") => all.reduce((s, a) => s + a[k], 0);
  const exact = sum("total");
  const total = i.roundOff ? Math.round(exact / 100) * 100 : exact;
  return {
    lines,
    charges,
    subtotal: lines.reduce((s, l) => s + l.amount, 0),
    overallDiscount: overall,
    discount: lines.reduce((s, l) => s + l.discount, 0),
    chargesTotal: charges.reduce((s, c) => s + c.amount, 0),
    taxable: sum("taxable"),
    cgst: sum("cgst"),
    sgst: sum("sgst"),
    igst: sum("igst"),
    tax: sum("tax"),
    roundOff: total - exact,
    total,
    byRate: [...groups.values()].sort((a, b) => a.rate - b.rate),
  };
}
export type QuotationTotals = ReturnType<typeof quotationTotals>;

/**
 * CGST + SGST when the goods or the work stay in the seller's state, IGST when they go to another one.
 * The place is the delivery / site address if there is one, otherwise the billing address. Staff can
 * override it, e.g. for a supply to an SEZ or goods sent to a third party.
 */
export function taxTypeOf(mode: string, sellerState: string, billState: string, shipSame: boolean, shipState: string): TaxType {
  if (mode === "intra" || mode === "inter") return mode;
  const place = (!shipSame && shipState) || billState || sellerState;
  return place === sellerState ? "intra" : "inter";
}
