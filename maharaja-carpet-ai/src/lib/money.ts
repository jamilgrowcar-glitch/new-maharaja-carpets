/**
 * Money helpers. All amounts are whole paise (₹1 = 100 paise), never floating rupees,
 * so totals cannot drift by rounding.
 */

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1234500 paise -> "₹12,345" ; 1234550 -> "₹12,345.50" */
export function formatINR(paise: number) {
  return (paise % 100 === 0 ? inr : inrPaise).format(paise / 100);
}

/** Converts a rupee amount typed in a form ("1,299.50") to paise, or null if empty/invalid. */
export function rupeesToPaise(input: string | null | undefined): number | null {
  if (input == null) return null;
  const cleaned = String(input).replace(/[₹,\s]/g, "");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Paise -> plain rupee string for form inputs ("1299.5"). */
export function paiseToRupeesInput(paise: number | null | undefined) {
  if (paise == null) return "";
  return (paise / 100).toString();
}

export const units: Record<string, string> = {
  piece: "piece",
  set: "set",
  "sq ft": "sq ft",
  "sq m": "sq m",
  roll: "roll",
  metre: "metre",
  panel: "panel",
  window: "window",
};

/** " / sq ft" for area-priced products, "" for pieces. */
export function perUnit(unit: string) {
  return unit === "piece" ? "" : ` / ${unit}`;
}

type Priced = { pricePaise: number | null; salePricePaise: number | null };

/**
 * The price a customer pays for a product or variant.
 * A sale price only counts when it is lower than the regular price.
 */
export function effectivePrice(item: Priced): { current: number | null; regular: number | null; onSale: boolean } {
  const regular = item.pricePaise;
  const sale = item.salePricePaise;
  if (regular == null) return { current: sale ?? null, regular: null, onSale: false };
  if (sale != null && sale < regular) return { current: sale, regular, onSale: true };
  return { current: regular, regular, onSale: false };
}

/** Variant price falls back to the product price when the variant has none of its own. */
export function variantPrice(product: Priced, variant: Priced) {
  if (variant.pricePaise == null && variant.salePricePaise == null) return effectivePrice(product);
  return effectivePrice({
    pricePaise: variant.pricePaise ?? product.pricePaise,
    salePricePaise: variant.salePricePaise,
  });
}

/** Lowest price across the product and its active variants (stored as displayPricePaise). */
export function lowestPrice(product: Priced & { priceType: string }, variants: (Priced & { isActive: boolean })[]) {
  if (product.priceType === "quote") return null;
  const candidates = [effectivePrice(product).current, ...variants.filter((v) => v.isActive).map((v) => variantPrice(product, v).current)];
  const nums = candidates.filter((n): n is number => n != null);
  return nums.length ? Math.min(...nums) : null;
}

/** GST included in a tax-inclusive price: price × rate ÷ (100 + rate), rounded to the paisa. */
export function gstIncluded(pricePaise: number, ratePercent: number) {
  return Math.round((pricePaise * ratePercent) / (100 + ratePercent));
}

/** GST to add on a tax-exclusive price. */
export function gstOnTop(pricePaise: number, ratePercent: number) {
  return Math.round((pricePaise * ratePercent) / 100);
}

export function discountPercent(regular: number, current: number) {
  if (regular <= 0 || current >= regular) return 0;
  return Math.round(((regular - current) / regular) * 100);
}
