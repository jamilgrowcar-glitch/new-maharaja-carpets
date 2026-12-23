import { describe, expect, it } from "vitest";
import { quotationTotals, spread, taxTypeOf, type CalcInput } from "@/lib/quotation/calc";
import { editorSchema, emptyCustomer, isPhone, missingForFinal, readCustomer, readEditor, readGst, unprintable, type EditorItem, type EditorState } from "@/lib/quotation/editor";
import { fileNameOf, fillNumber, formatProblem, fyOf, numberSeries, statusOf, subjectFrom } from "@/lib/quotation/labels";
import { SheetError, fromCsv, readSheetFile, toXlsx } from "@/lib/quotation/sheet";
import { amountInWords } from "@/lib/order-math";

const R = (rupees: number) => Math.round(rupees * 100);
const line = (quantity: number, rate: number, gstRate: number, discountPercent = 0) => ({ quantity, ratePaise: R(rate), gstRate, discountPercent });
const calc = (over: Partial<CalcInput>) => quotationTotals({ lines: [], charges: [], discountPercent: 0, discountFixedPaise: 0, priceMode: "exclusive", taxType: "intra", roundOff: false, ...over });

describe("quotation sums", () => {
  it("adds GST on top, split in two equal halves within the state", () => {
    const t = calc({ lines: [line(100, 55, 18)] });
    expect(t).toMatchObject({ subtotal: R(5500), taxable: R(5500), cgst: R(495), sgst: R(495), igst: 0, total: R(6490) });
  });
  it("uses IGST for another state", () => {
    expect(calc({ lines: [line(100, 55, 18)], taxType: "inter" })).toMatchObject({ cgst: 0, sgst: 0, igst: R(990), total: R(6490) });
  });
  it.each([0, 5, 12, 18, 28, 40, 7.5])("works with %s%%", (g) => {
    expect(calc({ lines: [line(1, 1000, g)] }).total).toBe(R(1000 + 10 * g));
  });
  it("keeps different rates apart", () => {
    const t = calc({ lines: [line(1, 1000, 5), line(2, 500, 18), line(1, 300, 18)] });
    expect(t.byRate.map((r) => [r.rate, r.taxable, r.cgst])).toEqual([[5, R(1000), R(25)], [18, R(1300), R(117)]]);
    expect(t.total).toBe(R(1000 + 50 + 1300 + 234));
  });
  it("takes GST out of prices that include it", () => {
    const t = calc({ lines: [line(1, 1180, 18)], priceMode: "inclusive" });
    expect(t).toMatchObject({ subtotal: R(1180), taxable: R(1000), cgst: R(90), sgst: R(90), total: R(1180) });
  });
  it("takes line discount, then the discount on all items, before GST", () => {
    // 10,000 less 10% = 9,000; + 1,000 = 10,000; less 5% = 9,500; GST 18% = 1,710
    const t = calc({ lines: [line(10, 1000, 18, 10), line(1, 1000, 18)], discountPercent: 5 });
    expect(t).toMatchObject({ subtotal: R(11000), discount: R(1500), overallDiscount: R(500), taxable: R(9500), tax: R(1710), total: R(11210) });
  });
  it("follows the formula: subtotal + GST + charges − discount", () => {
    const t = calc({ lines: [line(3, 333.33, 12, 2.5), line(7.125, 89.9, 5)], charges: [{ amountPaise: R(750), gstRate: 18 }, { amountPaise: R(120.5), gstRate: 0 }], discountFixedPaise: R(99.99) });
    expect(t.total).toBe(t.subtotal + t.tax + t.chargesTotal - t.discount);
    expect(t.tax).toBe(t.cgst + t.sgst);
    expect(t.lines.reduce((s, l) => s + l.discount, 0)).toBe(t.discount);
  });
  it("holds for many random quotations, in both price modes", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let k = 0; k < 400; k++) {
      const input: Partial<CalcInput> = {
        lines: Array.from({ length: 1 + rnd(6) }, () => ({ quantity: (1 + rnd(50000)) / 1000, ratePaise: rnd(500000), gstRate: [0, 5, 12, 18, 28, 3.25][rnd(6)], discountPercent: rnd(2) ? rnd(1000) / 10 : 0 })),
        charges: rnd(2) ? [{ amountPaise: rnd(100000), gstRate: 18 }] : [],
        priceMode: rnd(2) ? "inclusive" : "exclusive", taxType: rnd(2) ? "intra" : "inter", roundOff: Boolean(rnd(2)),
        ...(rnd(2) ? { discountPercent: rnd(100) } : { discountFixedPaise: rnd(50000) }),
      };
      const t = calc(input);
      const base = t.subtotal - t.discount + t.chargesTotal;
      expect(t.total).toBe((input.priceMode === "inclusive" ? base : base + t.tax) + t.roundOff);
      expect(t.taxable + t.tax + t.roundOff).toBe(t.total);
      expect(t.cgst).toBe(t.sgst);
      expect(t.byRate.reduce((s, r) => s + r.taxable, 0)).toBe(t.taxable);
      expect(Math.abs(t.roundOff)).toBeLessThanOrEqual(50);
      if (input.roundOff) expect(t.total % 100).toBe(0);
      expect(Number.isInteger(t.total) && t.total >= 0).toBe(true);
    }
  });
  it("stays exact for very large amounts", () => {
    expect(calc({ lines: [line(99999.999, 99999.99, 18)] }).subtotal).toBe(Number((99999999n * 9999999n * 2n + 1000n) / 2000n));
  });
  it("never discounts more than the items are worth", () => {
    expect(calc({ lines: [line(1, 100, 18)], discountFixedPaise: R(500) }).total).toBe(0);
  });
  it("shares an amount without losing a paisa", () => {
    expect(spread(100, [1, 1, 1])).toEqual([33, 34, 33]);
    expect(spread(5, [0, 0])).toEqual([0, 0]);
  });
  it("writes the total in words the Indian way", () => {
    expect(amountInWords(R(125450.5)).toLowerCase()).toContain("one lakh twenty five thousand four hundred fifty and fifty paise");
  });
});

describe("CGST + SGST or IGST", () => {
  const wb = "West Bengal";
  it("follows the place of delivery, else the billing address", () => {
    expect(taxTypeOf("auto", wb, wb, true, "")).toBe("intra");
    expect(taxTypeOf("auto", wb, "Odisha", true, "")).toBe("inter");
    expect(taxTypeOf("auto", wb, "Odisha", false, wb)).toBe("intra");
    expect(taxTypeOf("auto", wb, wb, false, "Bihar")).toBe("inter");
  });
  it("can be chosen by hand", () => {
    expect(taxTypeOf("inter", wb, wb, true, "")).toBe("inter");
    expect(taxTypeOf("intra", wb, "Goa", true, "")).toBe("intra");
  });
});

describe("numbers and names", () => {
  it("builds numbers like MHC/2026-27/0001", () => {
    expect(fillNumber(numberSeries("MHC/{FY}/{0000}", "2026-12-16"), 1)).toBe("MHC/2026-27/0001");
    expect(fillNumber(numberSeries("MHC/{FY}/{0000}", "2027-03-31"), 12345)).toBe("MHC/2026-27/12345");
    expect(fyOf("2027-04-01")).toBe("2027-28");
    expect(fillNumber(numberSeries("Q-{YYYY}-{00}", "2026-12-16"), 3)).toBe("Q-2026-03");
  });
  it("refuses formats without a running number", () => {
    expect(formatProblem("MHC/{FY}")).not.toBe("");
    expect(formatProblem("A{00}{00}")).not.toBe("");
    expect(formatProblem("MHC<{00}")).not.toBe("");
    expect(formatProblem("MHC/{FY}/{0000}")).toBe("");
  });
  it("makes a safe file name", () => expect(fileNameOf("MHC/2026-27/0001-R1")).toBe("Quotation-MHC-2026-27-0001-R1.pdf"));
  it("writes the subject from the items", () => {
    expect(subjectFrom([{ name: "Roller Blind", kind: "goods" }, { name: "Curtain", kind: "goods" }])).toBe("Quotation for Supply of Roller Blind and Curtain");
    expect(subjectFrom([{ name: "Sofa Cleaning", kind: "service" }])).toBe("Quotation for Sofa Cleaning");
    expect(subjectFrom([])).toBe("");
  });
  it("works out Expired and Replaced from the dates", () => {
    const q = { status: "sent", validUntil: "2026-12-15", supersededAt: null };
    expect(statusOf(q, "2026-12-15")).toBe("sent");
    expect(statusOf(q, "2026-12-16")).toBe("expired");
    expect(statusOf({ ...q, status: "accepted" }, "2027-01-01")).toBe("accepted");
    expect(statusOf({ ...q, supersededAt: new Date() }, "2026-12-15")).toBe("revised");
  });
});

const item = (over: Partial<EditorItem> = {}): EditorItem => ({ key: "a", catalogItemId: null, groupName: "Carpets", name: "Roller Carpet", description: "", kind: "goods", hsnSac: "", unit: "sq ft", quantity: "100", rate: "55", discount: "", gstRate: "18", ...over });
const state = (over: Partial<EditorState> = {}): EditorState => editorSchema.parse({ customer: { ...emptyCustomer("West Bengal"), name: "Test Buyer" }, date: "2026-12-16", validUntil: "2026-12-31", items: [item()], ...over });

describe("checking the form", () => {
  it("accepts a complete one", () => {
    const r = readEditor(state(), "West Bengal");
    expect(r.errors).toEqual({});
    expect(r.totals.total).toBe(R(6490));
    expect(missingForFinal(r)).toEqual([]);
  });
  it("points at every wrong field", () => {
    const s = state({ validUntil: "2026-12-01", discountValue: "abc", items: [item({ name: "", quantity: "0", rate: "x", discount: "101", gstRate: "101" })], charges: [{ key: "c", label: "", amount: "50", gstRate: "18" }] });
    s.customer = { ...s.customer, name: " ", phone: "12", email: "a@b", billState: "Nowhere", billPincode: "12" };
    expect(Object.keys(readEditor(s, "West Bengal").errors).sort()).toEqual(["charges.0.label", "customer.billPincode", "customer.billState", "customer.email", "customer.name", "customer.phone", "discountValue", "items.0.discount", "items.0.gstRate", "items.0.name", "items.0.quantity", "items.0.rate", "validUntil"]);
  });
  it("allows blank prices and GST in a draft but not in a final one", () => {
    const r = readEditor(state({ items: [item({ rate: "", gstRate: "" })] }), "West Bengal");
    expect(r.errors).toEqual({});
    expect(missingForFinal(r)).toHaveLength(2);
    expect(missingForFinal({ items: [], charges: [] })).toEqual(["Add at least one item."]);
  });
  it("accepts Indian number writing", () => {
    expect(readEditor(state({ items: [item({ quantity: "1,200.5", rate: "1,25,000" })] }), "West Bengal").items[0]).toMatchObject({ quantity: 1200.5, ratePaise: R(125000) });
    expect([readGst("18%"), readGst(""), readGst("12.5"), readGst("abc"), readGst("-5")]).toEqual([18, null, 12.5, undefined, undefined]);
  });
  it("checks the GSTIN against the state, and needs a delivery state when it differs", () => {
    const e: Record<string, string> = {};
    readCustomer({ ...emptyCustomer("Odisha"), name: "X", gstin: "19ABCDE1234F1Z5", shipSame: false }, e);
    expect(Object.keys(e).sort()).toEqual(["gstin", "shipAddress", "shipState"]);
  });
  it("knows phone numbers", () => {
    expect(["9830441961", "+91 98304 41961", "033-2244 5566", "9830441961 / 9830000000"].every(isPhone)).toBe(true);
    expect(["12", "hello", "98304419610000000"].some(isPhone)).toBe(false);
  });
  it("finds letters the PDF can't print", () => {
    expect(unprintable("Kolkata – 700014 “ok” ₹5 × 3")).toBe("");
    expect(unprintable("নমস্কার").length).toBeGreaterThan(0);
  });
});

describe("Excel and CSV", () => {
  const rows = [["Name", "GST %", "Note"], ["Sofa & <Chair>", 18, 'He said "hi"'], ["=1+1", 5.5, null], ["বাংলা, two\nlines", 0, "x"]];
  it("reads back its own Excel file", () => {
    expect(readSheetFile(toXlsx(rows, { sheet: "Products/1" }))).toEqual([["Name", "GST %", "Note"], ["Sofa & <Chair>", "18", 'He said "hi"'], ["=1+1", "5.5"], ["বাংলা, two\nlines", "0", "x"]]);
  });
  it("reads CSV with quotes, semicolons and a BOM", () => {
    expect(fromCsv('﻿A,B\r\n"x, ""y""",2\r\n')).toEqual([["A", "B"], ['x, "y"', "2"], [""]]);
    expect(fromCsv("A;B\n1;2")).toEqual([["A", "B"], ["1", "2"]]);
  });
  it("refuses other files politely", () => {
    expect(() => readSheetFile(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toThrow(SheetError);
    expect(() => readSheetFile(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]))).toThrow(SheetError);
    expect(() => readSheetFile(new Uint8Array([1, 0, 2, 0]))).toThrow(SheetError);
  });
});
