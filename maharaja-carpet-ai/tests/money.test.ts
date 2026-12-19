import { describe, expect, it } from "vitest";
import { discountPercent, effectivePrice, formatINR, gstIncluded, gstOnTop, lowestPrice, rupeesToPaise, variantPrice } from "../src/lib/money";

describe("rupeesToPaise", () => {
  it("converts typed rupee amounts to whole paise", () => {
    expect(rupeesToPaise("1299")).toBe(129900);
    expect(rupeesToPaise("1,299.5")).toBe(129950);
    expect(rupeesToPaise("₹ 1,299.05")).toBe(129905);
    expect(rupeesToPaise("0.1")).toBe(10);
  });
  it("rejects anything that is not a plain amount", () => {
    expect(rupeesToPaise("")).toBeNull();
    expect(rupeesToPaise("abc")).toBeNull();
    expect(rupeesToPaise("-5")).toBeNull();
    expect(rupeesToPaise("1.234")).toBeNull();
    expect(rupeesToPaise(null)).toBeNull();
  });
});

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(13780000)).toBe("₹1,37,800");
    expect(formatINR(2102034)).toBe("₹21,020.34");
    expect(formatINR(1850)).toBe("₹18.50");
    expect(formatINR(-1850)).toBe("-₹18.50");
  });
});

describe("prices", () => {
  it("only counts a sale price that is lower than the regular price", () => {
    expect(effectivePrice({ pricePaise: 1000, salePricePaise: 800 })).toEqual({ current: 800, regular: 1000, onSale: true });
    expect(effectivePrice({ pricePaise: 1000, salePricePaise: 1200 })).toEqual({ current: 1000, regular: 1000, onSale: false });
  });
  it("lets a variant fall back to the product price", () => {
    const product = { pricePaise: 5000, salePricePaise: 4500 };
    expect(variantPrice(product, { pricePaise: null, salePricePaise: null }).current).toBe(4500);
    expect(variantPrice(product, { pricePaise: 6000, salePricePaise: null }).current).toBe(6000);
  });
  it("finds the lowest price across active variants, and none for quote items", () => {
    const product = { pricePaise: 5000, salePricePaise: null, priceType: "fixed" };
    const variants = [
      { pricePaise: 4000, salePricePaise: null, isActive: true },
      { pricePaise: 1000, salePricePaise: null, isActive: false },
    ];
    expect(lowestPrice(product, variants)).toBe(4000);
    expect(lowestPrice({ ...product, priceType: "quote" }, variants)).toBeNull();
  });
  it("calculates discount percent", () => {
    expect(discountPercent(74900, 68900)).toBe(8);
    expect(discountPercent(1000, 1000)).toBe(0);
  });
});

describe("GST", () => {
  it("extracts GST from a tax-inclusive price", () => {
    // ₹1,37,800 including 18% GST contains ₹21,020.34 of GST
    expect(gstIncluded(13780000, 18)).toBe(2102034);
    expect(gstIncluded(11800, 18)).toBe(1800);
    expect(gstIncluded(10000, 0)).toBe(0);
  });
  it("adds GST to a tax-exclusive price", () => {
    expect(gstOnTop(10000, 18)).toBe(1800);
    expect(gstOnTop(10000, 5)).toBe(500);
  });
});
