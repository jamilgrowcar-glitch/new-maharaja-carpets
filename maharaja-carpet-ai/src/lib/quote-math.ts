import { splitTax, type TaxType } from "./order-math";

/**
 * Quotation arithmetic in whole paise, kept free of database code so it can be tested.
 *
 * Quotation rates are entered BEFORE GST (the usual way for project quotations in India):
 *   base     = quantity × rate              (quantities may be fractional, e.g. 182.5 sq ft)
 *   discount = base × discount %
 *   taxable  = base − discount
 *   GST      = taxable × GST rate
 *   total    = taxable + GST
 * Every step is rounded to the nearest paisa.
 */

export type QuoteLineInput = { quantity: number; ratePaise: number; discountPercent: number; gstRate: number };

export function quoteLine(l: QuoteLineInput) {
  const base = Math.round(l.quantity * l.ratePaise);
  const discount = Math.round((base * l.discountPercent) / 100);
  const taxable = base - discount;
  const tax = Math.round((taxable * l.gstRate) / 100);
  return { base, discount, taxable, tax, total: taxable + tax };
}

export function quoteTotals(lines: QuoteLineInput[], taxType: TaxType) {
  const amounts = lines.map(quoteLine);
  const sum = (k: keyof ReturnType<typeof quoteLine>) => amounts.reduce((s, a) => s + a[k], 0);
  const tax = sum("tax");
  return { lines: amounts, subtotal: sum("base"), discount: sum("discount"), taxable: sum("taxable"), tax, total: sum("total"), ...splitTax(tax, taxType) };
}

// ── Quotation lines typed by staff ──────────────────────────

/** "1,250.50" → 125050 paise. Null if it isn't a valid amount (at most 2 decimals). */
export function rupeesToPaise(s: string) {
  const t = s.replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [r, p = ""] = t.split(".");
  return Number(r) * 100 + Number(p.padEnd(2, "0"));
}

export const GST_RATES = [0, 3, 5, 12, 18, 28, 40];

export type QuoteItemRow = { kind: "goods" | "service"; description: string; details: string; hsnSac: string; unit: string; quantity: number; ratePaise: number; discountPercent: number; gstRate: number };

/** Reads the item rows of the quotation builder (it_desc, it_qty, … repeated per row). Blank rows are skipped. */
export function readQuoteItems(fd: { getAll(name: string): unknown[] }) {
  const col = (k: string) => fd.getAll(k).map((v) => String(v ?? "").trim());
  const [kind, desc, details, hsn, unit, qty, rate, disc, gst] = ["it_kind", "it_desc", "it_details", "it_hsn", "it_unit", "it_qty", "it_rate", "it_disc", "it_gst"].map(col);
  const items: QuoteItemRow[] = [];
  const errors: Record<string, string> = {};
  for (let i = 0; i < Math.min(desc.length, 100); i++) {
    if (!desc[i] && !qty[i] && !rate[i]) continue;
    const q = Number((qty[i] ?? "").replace(/,/g, ""));
    const r = rupeesToPaise(rate[i] ?? "");
    const d = disc[i] ? Number(disc[i]) : 0;
    const g = Number(gst[i]);
    const problems = [
      desc[i].length < 2 ? "description" : "",
      !Number.isFinite(q) || q <= 0 || q > 1_000_000 ? "quantity" : "",
      r == null || r > 10_000_000_00 ? "rate (₹, up to 2 decimals)" : "",
      !Number.isFinite(d) || d < 0 || d > 100 ? "discount (0–100%)" : "",
      !GST_RATES.includes(g) ? "GST rate" : "",
    ].filter(Boolean);
    if (problems.length) {
      errors[`it_${i}`] = `Check the ${problems.join(", ")}`;
      continue;
    }
    items.push({
      kind: kind[i] === "service" ? "service" : "goods",
      description: desc[i].slice(0, 200),
      details: (details[i] ?? "").slice(0, 300),
      hsnSac: (hsn[i] ?? "").replace(/\s/g, "").slice(0, 10),
      unit: (unit[i] || "piece").slice(0, 20),
      quantity: Math.round(q * 1000) / 1000,
      ratePaise: r!,
      discountPercent: Math.round(d * 100) / 100,
      gstRate: g,
    });
  }
  return { items, errors };
}

// ── Measurements ────────────────────────────────────────────

export const LENGTH_UNITS = { ft: "feet", in: "inches", m: "metres", cm: "cm" } as const;
export type LengthUnit = keyof typeof LENGTH_UNITS;
const TO_FEET: Record<LengthUnit, number> = { ft: 1, in: 1 / 12, m: 3.28084, cm: 0.0328084 };

export type MeasurementRow = { area: string; length: number | null; width: number | null; height: number | null; unit: LengthUnit; quantity: number; note: string };

/** Floor or wall area of one row in square feet (length × width × count), or null if a size is missing. */
export function rowAreaSqFt(r: MeasurementRow) {
  if (!r.length || !r.width) return null;
  const f = TO_FEET[r.unit];
  return r.length * f * (r.width * f) * (r.quantity || 1);
}

export function totalAreaSqFt(rows: MeasurementRow[]) {
  return rows.reduce((s, r) => s + (rowAreaSqFt(r) ?? 0), 0);
}

/** 182.456 → "182.46", 12 → "12" */
export function fmtNum(n: number, digits = 2) {
  return Number(n.toFixed(digits)).toLocaleString("en-IN", { maximumFractionDigits: digits });
}

const MAX_ROWS = 40;

/**
 * Reads measurement rows from a form (fields m_area, m_length, m_width, m_height, m_unit, m_qty, m_note,
 * repeated once per row). Blank rows are skipped. Returns errors keyed by `m_<row>`.
 */
export function readMeasurements(fd: { getAll(name: string): unknown[] }) {
  const col = (k: string) => fd.getAll(k).map((v) => String(v ?? "").trim());
  const [area, length, width, height, unit, qty, note] = ["m_area", "m_length", "m_width", "m_height", "m_unit", "m_qty", "m_note"].map(col);
  const rows: MeasurementRow[] = [];
  const errors: Record<string, string> = {};
  const n = Math.min(area.length, MAX_ROWS);
  const num = (s: string | undefined) => {
    if (!s) return null;
    const v = Number(s.replace(/,/g, ""));
    return Number.isFinite(v) ? v : NaN;
  };
  for (let i = 0; i < n; i++) {
    const r = { l: num(length[i]), w: num(width[i]), h: num(height[i]), q: num(qty[i]) };
    const blank = !area[i] && r.l == null && r.w == null && r.h == null && !note[i];
    if (blank) continue;
    const bad = [r.l, r.w, r.h].some((v) => v != null && (Number.isNaN(v) || v <= 0 || v > 100_000)) || (r.q != null && (Number.isNaN(r.q) || r.q < 1 || r.q > 10_000 || !Number.isInteger(r.q)));
    if (bad) {
      errors[`m_${i}`] = "Sizes must be positive numbers and the count a whole number";
      continue;
    }
    if (r.l == null && r.w == null && r.h == null && !note[i]) {
      errors[`m_${i}`] = "Add at least one size, or a note";
      continue;
    }
    rows.push({
      area: area[i].slice(0, 60) || `Area ${rows.length + 1}`,
      length: r.l,
      width: r.w,
      height: r.h,
      unit: (unit[i] in LENGTH_UNITS ? unit[i] : "ft") as LengthUnit,
      quantity: r.q ?? 1,
      note: note[i].slice(0, 200),
    });
  }
  return { rows, errors };
}

export function parseMeasurements(json: string): MeasurementRow[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((r) => r && typeof r.area === "string") : [];
  } catch {
    return [];
  }
}

/** "12 × 10 ft", "Width 6 × height 7.5 ft" etc. for display. */
export function sizeText(r: MeasurementRow) {
  const parts = [r.length, r.width, r.height].filter((v): v is number => v != null).map((v) => fmtNum(v));
  return parts.length ? `${parts.join(" × ")} ${r.unit}` : "";
}
