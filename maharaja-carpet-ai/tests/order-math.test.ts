import { describe, expect, it } from "vitest";
import { amountInWords, deliveryCharge, financialYear, lineAmounts, orderTotals, splitTax, taxTypeFor } from "../src/lib/order-math";
import { hmacHex, sameToken, signaturesMatch, verifyCheckoutSignature } from "../src/lib/signatures";

describe("lineAmounts", () => {
  it("works out GST inside a price that includes GST", () => {
    // ₹11,800 incl. 18% GST → taxable ₹10,000, GST ₹1,800
    expect(lineAmounts({ unitPricePaise: 1_180_000, quantity: 1, gstRate: 18, priceIncludesTax: true })).toEqual({ shown: 1_180_000, taxable: 1_000_000, tax: 180_000, total: 1_180_000 });
  });
  it("adds GST on top of a price that excludes GST", () => {
    expect(lineAmounts({ unitPricePaise: 50_000, quantity: 3, gstRate: 12, priceIncludesTax: false })).toEqual({ shown: 150_000, taxable: 150_000, tax: 18_000, total: 168_000 });
  });
  it("handles 0% GST", () => {
    expect(lineAmounts({ unitPricePaise: 999, quantity: 2, gstRate: 0, priceIncludesTax: true }).tax).toBe(0);
  });
});

describe("deliveryCharge", () => {
  it("charges the fee below the free-delivery amount", () => {
    expect(deliveryCharge(40_000, 5_000, 100_000)).toBe(5_000);
  });
  it("is free at or above the free-delivery amount", () => {
    expect(deliveryCharge(100_000, 5_000, 100_000)).toBe(0);
  });
  it("is never free when no free-delivery amount is set", () => {
    expect(deliveryCharge(10_000_000, 5_000, null)).toBe(5_000);
  });
  it("is zero when no fee is set", () => {
    expect(deliveryCharge(100, 0, null)).toBe(0);
  });
});

describe("tax type and split", () => {
  it("same state → CGST + SGST, other state → IGST, no seller state → not split", () => {
    expect(taxTypeFor("Maharashtra", "Maharashtra")).toBe("intra");
    expect(taxTypeFor("Maharashtra", "Karnataka")).toBe("inter");
    expect(taxTypeFor("", "Karnataka")).toBe("unknown");
  });
  it("splits odd paise without losing any", () => {
    const s = splitTax(1001, "intra");
    expect(s.cgst + s.sgst).toBe(1001);
    expect(splitTax(1001, "inter")).toEqual({ cgst: 0, sgst: 0, igst: 1001 });
    expect(splitTax(1001, "unknown")).toEqual({ cgst: 0, sgst: 0, igst: 0 });
  });
});

describe("orderTotals", () => {
  const lines = [
    { unitPricePaise: 1_180_000, quantity: 1, gstRate: 18, priceIncludesTax: true },
    { unitPricePaise: 50_000, quantity: 3, gstRate: 12, priceIncludesTax: false },
  ];
  it("adds goods, GST on top and delivery; tax includes delivery GST", () => {
    const t = orderTotals(lines, { deliveryFeePaise: 11_800, freeDeliveryAbovePaise: null, taxType: "inter" });
    expect(t.subtotal).toBe(1_330_000);
    expect(t.delivery).toBe(11_800);
    expect(t.deliveryTax).toBe(1_800);
    expect(t.total).toBe(1_180_000 + 168_000 + 11_800);
    expect(t.tax).toBe(180_000 + 18_000 + 1_800);
    expect(t.taxable + t.tax).toBe(t.total);
    expect(t.igst).toBe(t.tax);
  });
  it("gives free delivery once the subtotal reaches the threshold", () => {
    const t = orderTotals(lines, { deliveryFeePaise: 11_800, freeDeliveryAbovePaise: 1_000_000, taxType: "intra" });
    expect(t.delivery).toBe(0);
    expect(t.cgst + t.sgst).toBe(t.tax);
  });
});

describe("financialYear (India, April–March, IST)", () => {
  it("rolls over on 1 April India time", () => {
    expect(financialYear(new Date("2027-03-31T18:29:00Z"))).toBe("2026-27"); // 31 Mar 23:59 IST
    expect(financialYear(new Date("2027-03-31T18:31:00Z"))).toBe("2027-28"); // 1 Apr 00:01 IST
    expect(financialYear(new Date("2026-12-14T10:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2099-06-01T00:00:00Z"))).toBe("2099-00");
  });
});

describe("amountInWords", () => {
  it("uses lakh and crore", () => {
    expect(amountInWords(123_456_750)).toBe("Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only");
    expect(amountInWords(25_00_00_000_00)).toBe("Rupees Twenty Five Crore Only");
    expect(amountInWords(0)).toBe("Rupees Zero Only");
    expect(amountInWords(11_800)).toBe("Rupees One Hundred Eighteen Only");
  });
});

describe("payment signatures", () => {
  const secret = "test_secret_value";
  it("accepts the correct Razorpay-style signature", () => {
    const sig = hmacHex("order_ABC|pay_XYZ", secret);
    expect(verifyCheckoutSignature("order_ABC", "pay_XYZ", sig, secret)).toBe(true);
  });
  it("rejects a tampered or swapped signature", () => {
    const sig = hmacHex("order_ABC|pay_XYZ", secret);
    expect(verifyCheckoutSignature("order_ABC", "pay_OTHER", sig, secret)).toBe(false);
    expect(verifyCheckoutSignature("order_ABC", "pay_XYZ", sig, "wrong_secret")).toBe(false);
    expect(verifyCheckoutSignature("order_ABC", "pay_XYZ", "", secret)).toBe(false);
    expect(verifyCheckoutSignature("order_ABC", "pay_XYZ", "zz" + sig.slice(2), secret)).toBe(false);
  });
  it("compares without throwing on bad lengths", () => {
    expect(signaturesMatch("abcd", "abc")).toBe(false);
  });
});

describe("private link tokens", () => {
  it("accepts only the exact token and never throws on odd input", () => {
    expect(sameToken("abcd", "abcd")).toBe(true);
    for (const bad of ["abce", "abc", "", null, undefined, "éééé", "ab\u0000d"]) expect(sameToken("abcd", bad)).toBe(false);
    expect(sameToken("", "")).toBe(false);
  });
});