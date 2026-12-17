import { describe, expect, it } from "vitest";
import { CODE_PATTERN, couponTerms, couponWorth, evaluateCoupon, isLive, normaliseCode, spread, type CouponFacts, type CouponLine, type CouponRule } from "../src/lib/coupon-rules";
import { orderTotals } from "../src/lib/order-math";

const rule = (over: Partial<CouponRule> = {}): CouponRule => ({
  code: "SAVE10", kind: "percent", percent: 10, amountPaise: 0, maxDiscountPaise: null, minOrderPaise: 0, startsOn: "", endsOn: "", totalLimit: null, perCustomerLimit: null,
  firstOrderOnly: false, excludeSale: false, scope: "all", isActive: true, ...over,
});
const facts = (over: Partial<CouponFacts> = {}): CouponFacts => ({ today: "2026-12-15", usedTotal: 0, usedByCustomer: 0, customerHasOrders: false, productIds: new Set(), categoryIds: new Set(), ...over });
const line = (amountPaise: number, over: Partial<CouponLine> = {}): CouponLine => ({ productId: 1, categoryId: 1, onSale: false, amountPaise, ...over });
const discountOf = (c: CouponRule, lines: CouponLine[], f = facts()) => {
  const r = evaluateCoupon(c, lines, f);
  if (!r.ok) throw new Error(r.message);
  return r;
};
const refusal = (c: CouponRule, lines: CouponLine[], f = facts()) => {
  const r = evaluateCoupon(c, lines, f);
  return r.ok ? "accepted" : `${r.waiting ? "waiting" : "refused"}: ${r.message}`;
};

describe("spread", () => {
  it("shares out every paisa and never more than a line is worth", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 2000; i++) {
      const w = Array.from({ length: 1 + rnd(6) }, () => (rnd(4) === 0 ? 0 : rnd(5_000_000)));
      const total = w.reduce((a, b) => a + b, 0);
      const amount = rnd(total + 1);
      const s = spread(amount, w);
      expect(s.reduce((a, b) => a + b, 0)).toBe(total ? amount : 0);
      s.forEach((x, k) => expect(x >= 0 && x <= w[k]).toBe(true));
    }
  });
  it("stays exact for very large orders", () => {
    const w = [99_999_999_999, 1, 88_888_888_888];
    expect(spread(77_777_777_777, w).reduce((a, b) => a + b, 0)).toBe(77_777_777_777);
  });
});

describe("how much a code takes off", () => {
  it("percentage, with a highest discount", () => {
    expect(discountOf(rule(), [line(100_000), line(50_000)])).toMatchObject({ discount: 15_000, shares: [10_000, 5_000] });
    expect(discountOf(rule({ maxDiscountPaise: 9_000 }), [line(100_000), line(50_000)])).toMatchObject({ discount: 9_000, shares: [6_000, 3_000] });
  });
  it("fixed amount, never more than the items are worth", () => {
    expect(discountOf(rule({ kind: "amount", amountPaise: 20_000 }), [line(100_000)]).discount).toBe(20_000);
    expect(discountOf(rule({ kind: "amount", amountPaise: 200_000 }), [line(100_000)]).discount).toBe(100_000);
  });
  it("free delivery takes nothing off the items", () => {
    expect(discountOf(rule({ kind: "delivery" }), [line(100_000)])).toEqual({ ok: true, discount: 0, shares: [0], freeDelivery: true });
  });
  it("only counts the chosen products and categories", () => {
    const c = rule({ scope: "selected" });
    const lines = [line(100_000), line(50_000, { productId: 2, categoryId: 9 }), line(30_000, { productId: 3, categoryId: 4 })];
    expect(discountOf(c, lines, facts({ productIds: new Set([2]), categoryIds: new Set([4]) })).shares).toEqual([0, 5_000, 3_000]);
    // The chosen product was deleted: the code must not start working on everything.
    expect(refusal(c, lines)).toMatch(/^waiting/);
  });
  it("can leave out sale items", () => {
    expect(discountOf(rule({ excludeSale: true }), [line(100_000), line(50_000, { onSale: true })]).shares).toEqual([10_000, 0]);
    expect(refusal(rule({ excludeSale: true }), [line(50_000, { onSale: true })])).toContain("does not apply to items on sale");
  });
});

describe("when a code is refused", () => {
  const cart = [line(100_000)];
  it("switched off or not started looks like a wrong code", () => {
    expect(refusal(rule({ isActive: false }), cart)).toBe("refused: This code is not valid.");
    expect(refusal(rule({ startsOn: "2026-12-16" }), cart)).toBe("refused: This code is not valid.");
  });
  it("works on its first and last day, not after", () => {
    expect(discountOf(rule({ startsOn: "2026-12-15", endsOn: "2026-12-15" }), cart).discount).toBe(10_000);
    expect(refusal(rule({ endsOn: "2026-12-14" }), cart)).toContain("has ended");
    expect(isLive({ startsOn: "", endsOn: "" }, "2026-12-15")).toBe(true);
  });
  it("limits", () => {
    expect(refusal(rule({ totalLimit: 5 }), cart, facts({ usedTotal: 5 }))).toContain("fully used");
    expect(refusal(rule({ perCustomerLimit: 1 }), cart, facts({ usedByCustomer: 1 }))).toContain("already used");
    expect(refusal(rule({ firstOrderOnly: true }), cart, facts({ customerHasOrders: true }))).toContain("first order");
  });
  it("says how much is missing for the smallest order", () => {
    expect(refusal(rule({ minOrderPaise: 150_000 }), cart)).toBe("waiting: Add ₹500 more to use the code SAVE10.");
    expect(discountOf(rule({ minOrderPaise: 100_000 }), cart).discount).toBe(10_000);
    expect(refusal(rule(), [])).toMatch(/^waiting/);
  });
});

describe("GST after a discount", () => {
  const lines = [
    { unitPricePaise: 1_180_000, quantity: 1, gstRate: 18, priceIncludesTax: true },
    { unitPricePaise: 50_000, quantity: 3, gstRate: 12, priceIncludesTax: false },
  ];
  it("is worked out on the reduced price of each line", () => {
    const t = orderTotals(lines, { deliveryFeePaise: 11_800, freeDeliveryAbovePaise: null, taxType: "intra", discounts: [118_000, 15_000] });
    expect(t.subtotal).toBe(1_330_000);
    expect(t.discount).toBe(133_000);
    expect(t.lines[0]).toEqual({ shown: 1_180_000, taxable: 900_000, tax: 162_000, total: 1_062_000 });
    expect(t.lines[1]).toEqual({ shown: 150_000, taxable: 135_000, tax: 16_200, total: 151_200 });
    expect(t.total).toBe(1_062_000 + 151_200 + 11_800);
    expect(t.taxable + t.tax).toBe(t.total);
    expect(t.cgst + t.sgst).toBe(t.tax);
  });
  it("a code never makes delivery dearer", () => {
    const opts = { deliveryFeePaise: 20_000, freeDeliveryAbovePaise: 1_330_000, taxType: "inter" as const };
    expect(orderTotals(lines, opts).delivery).toBe(0);
    expect(orderTotals(lines, { ...opts, discounts: [1_000, 0] }).delivery).toBe(0);
    expect(orderTotals(lines, { ...opts, freeDeliveryAbovePaise: null, freeDelivery: true }).delivery).toBe(0);
  });
});

describe("words and codes", () => {
  it("cleans up what people type", () => {
    expect(normaliseCode(" save 10 ")).toBe("SAVE10");
    expect(["SAVE10", "A-1", "DIWALI-2026"].every((c) => CODE_PATTERN.test(c))).toBe(true);
    expect(["AB", "-SAVE", "SAVE-", "SAVE_10", "x".repeat(25)].some((c) => CODE_PATTERN.test(c))).toBe(false);
  });
  it("describes a code", () => {
    expect(couponWorth(rule({ maxDiscountPaise: 50_000 }))).toBe("10% off, up to ₹500");
    expect(couponTerms(rule({ minOrderPaise: 200_000, perCustomerLimit: 1, endsOn: "2026-12-31" }))).toEqual(["Items must come to ₹2,000 or more", "One use per customer", "Until Thu, 31 Dec 2026"]);
  });
});
