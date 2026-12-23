import { formatYmd } from "./booking-dates";
import { formatINR } from "./money";

/**
 * What a discount code is worth for a given cart. No database code, so it can be tested on its own.
 *
 * - The discount comes off the prices as shown, before GST is worked out.
 * - It is shared between the items the code covers, to the exact paisa, so GST is right for every
 *   rate and the invoice adds up.
 * - Dates are India calendar dates ("YYYY-MM-DD"); the first and last day both count.
 */

export const COUPON_KINDS = { percent: "Percentage off", amount: "Fixed amount off", delivery: "Free delivery" } as const;
export type CouponKind = keyof typeof COUPON_KINDS;

/** Capital letters, numbers and dashes, 3 to 24 characters. */
export const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,22}[A-Z0-9]$/;
export const normaliseCode = (s: string) => s.toUpperCase().replace(/\s+/g, "");

export type CouponRule = {
  code: string;
  kind: string;
  percent: number;
  amountPaise: number;
  maxDiscountPaise: number | null;
  minOrderPaise: number;
  startsOn: string;
  endsOn: string;
  totalLimit: number | null;
  perCustomerLimit: number | null;
  firstOrderOnly: boolean;
  excludeSale: boolean;
  scope: string;
  isActive: boolean;
};

export type CouponLine = { productId: number; categoryId: number; onSale: boolean; amountPaise: number };

export type CouponFacts = {
  today: string;
  /** Orders already using the code (cancelled ones don't count) */
  usedTotal: number;
  usedByCustomer: number;
  customerHasOrders: boolean;
  /** For scope "selected": the chosen products, and the chosen categories with everything under them */
  productIds: ReadonlySet<number>;
  categoryIds: ReadonlySet<number>;
};

export type CouponResult =
  | { ok: true; discount: number; shares: number[]; freeDelivery: boolean }
  /** waiting = the cart can still grow into it ("add ₹500 more"); otherwise the code can't be used at all */
  | { ok: false; waiting: boolean; message: string };

/** Is a date range open today? "" = no limit on that side. */
export function isLive(range: { startsOn: string; endsOn: string }, today: string) {
  return (!range.startsOn || range.startsOn <= today) && (!range.endsOn || today <= range.endsOn);
}

/** Splits an amount over several values in proportion, in whole paise that add up exactly. No share exceeds its value. */
export function spread(amount: number, weights: number[]) {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return weights.map(() => 0);
  let before = 0;
  let given = 0;
  return weights.map((w) => {
    before += w;
    // BigInt: amount × value can pass the largest whole number JavaScript counts exactly.
    const upTo = Number((BigInt(amount) * BigInt(before)) / BigInt(total));
    const share = upTo - given;
    given = upTo;
    return share;
  });
}

const refuse = (message: string, waiting = false): CouponResult => ({ ok: false, waiting, message });

export function evaluateCoupon(c: CouponRule, lines: CouponLine[], f: CouponFacts): CouponResult {
  // A code that is off or not started looks the same as one that doesn't exist.
  if (!c.isActive || (c.startsOn && f.today < c.startsOn)) return refuse("This code is not valid.");
  if (c.endsOn && f.today > c.endsOn) return refuse(`The code ${c.code} has ended.`);
  if (c.totalLimit != null && f.usedTotal >= c.totalLimit) return refuse(`The code ${c.code} has been fully used.`);
  if (c.firstOrderOnly && f.customerHasOrders) return refuse(`The code ${c.code} is only for a first order.`);
  if (c.perCustomerLimit != null && f.usedByCustomer >= c.perCustomerLimit) {
    return refuse(c.perCustomerLimit === 1 ? `You have already used the code ${c.code}.` : `You have already used the code ${c.code} ${f.usedByCustomer} times.`);
  }

  const covered = lines.map((l) => {
    const chosen = c.scope !== "selected" || f.productIds.has(l.productId) || f.categoryIds.has(l.categoryId);
    return chosen && !(c.excludeSale && l.onSale) ? l.amountPaise : 0;
  });
  const base = covered.reduce((s, x) => s + x, 0);
  if (base <= 0) {
    const why = c.excludeSale && c.scope !== "selected" ? "It does not apply to items on sale." : "Nothing in your cart is part of this offer yet.";
    return refuse(lines.length ? `The code ${c.code} gives no discount here. ${why}` : `The code ${c.code} will be used once you add something to your cart.`, true);
  }
  if (base < c.minOrderPaise) {
    const what = c.scope === "selected" || c.excludeSale ? " of the items in this offer" : "";
    return refuse(`Add ${formatINR(c.minOrderPaise - base)} more${what} to use the code ${c.code}.`, true);
  }

  if (c.kind === "delivery") return { ok: true, discount: 0, shares: lines.map(() => 0), freeDelivery: true };
  let discount = c.kind === "percent" ? Number((BigInt(base) * BigInt(c.percent)) / BigInt(100)) : c.amountPaise;
  if (c.kind === "percent" && c.maxDiscountPaise != null) discount = Math.min(discount, c.maxDiscountPaise);
  discount = Math.min(discount, base);
  return { ok: true, discount, shares: spread(discount, covered), freeDelivery: false };
}

/** "10% off, up to ₹500" */
export function couponWorth(c: Pick<CouponRule, "kind" | "percent" | "amountPaise" | "maxDiscountPaise">) {
  if (c.kind === "delivery") return "Free delivery";
  if (c.kind === "amount") return `${formatINR(c.amountPaise)} off`;
  return `${c.percent}% off${c.maxDiscountPaise != null ? `, up to ${formatINR(c.maxDiscountPaise)}` : ""}`;
}

/** The conditions of a code in plain words, for customers. `covers` = names of the chosen categories and products. */
export function couponTerms(c: CouponRule, covers: string[] = []) {
  const t: string[] = [];
  if (c.scope === "selected") t.push(covers.length ? `For: ${covers.join(", ")}` : "For selected products");
  if (c.minOrderPaise > 0) t.push(`${c.scope === "selected" || c.excludeSale ? "Items in this offer" : "Items"} must come to ${formatINR(c.minOrderPaise)} or more`);
  if (c.excludeSale) t.push("Not on items already on sale");
  if (c.firstOrderOnly) t.push("First order only");
  if (c.perCustomerLimit != null) t.push(c.perCustomerLimit === 1 ? "One use per customer" : `Up to ${c.perCustomerLimit} uses per customer`);
  if (c.totalLimit != null) t.push("Limited number of uses");
  if (c.endsOn) t.push(`Until ${formatYmd(c.endsOn)}`);
  return t;
}
