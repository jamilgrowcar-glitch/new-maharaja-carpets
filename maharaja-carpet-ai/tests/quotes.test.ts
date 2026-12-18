import { describe, expect, it } from "vitest";
import {
  fmtNum, parseMeasurements, quoteLine, quoteTotals, readMeasurements, readQuoteItems, rowAreaSqFt, rupeesToPaise, sizeText, totalAreaSqFt,
  type MeasurementRow,
} from "../src/lib/quote-math";
import { guessProjectType, PROJECT_TYPES, quoteRef } from "../src/lib/quote-labels";

/** A FormData stand-in: each key maps to the list of values posted under it. */
const form = (fields: Record<string, string[]>) => ({ getAll: (k: string) => fields[k] ?? [] });

describe("quoteLine (rates before GST, rounded to the paisa at each step)", () => {
  it("multiplies, discounts, then adds GST", () => {
    // 10 × ₹1,000 = ₹10,000; 10% off = ₹9,000; 18% GST = ₹1,620
    expect(quoteLine({ quantity: 10, ratePaise: 100000, discountPercent: 10, gstRate: 18 })).toEqual({
      base: 1000000, discount: 100000, taxable: 900000, tax: 162000, total: 1062000,
    });
  });

  it("handles fractional quantities such as square feet", () => {
    // 182.5 sq ft × ₹85.50 = ₹15,603.75
    const l = quoteLine({ quantity: 182.5, ratePaise: 8550, discountPercent: 0, gstRate: 18 });
    expect(l.base).toBe(1560375);
    expect(l.tax).toBe(Math.round(1560375 * 0.18));
    expect(l.total).toBe(l.taxable + l.tax);
  });

  it("rounds half-paise and keeps total = taxable + tax", () => {
    const l = quoteLine({ quantity: 3, ratePaise: 3333, discountPercent: 12.5, gstRate: 5 });
    expect(l.base).toBe(9999);
    expect(l.discount).toBe(1250); // 1249.875 → 1250
    expect(l.taxable).toBe(8749);
    expect(l.tax).toBe(437); // 437.45 → 437
    expect(l.total).toBe(9186);
  });

  it("allows 0% GST and a 100% discount", () => {
    expect(quoteLine({ quantity: 1, ratePaise: 5000, discountPercent: 0, gstRate: 0 }).total).toBe(5000);
    expect(quoteLine({ quantity: 2, ratePaise: 5000, discountPercent: 100, gstRate: 18 }).total).toBe(0);
  });
});

describe("quoteTotals", () => {
  const lines = [
    { quantity: 2, ratePaise: 1500000, discountPercent: 0, gstRate: 18 },
    { quantity: 120, ratePaise: 4500, discountPercent: 5, gstRate: 18 },
    { quantity: 1, ratePaise: 250000, discountPercent: 0, gstRate: 18 },
  ];

  it("adds up the lines", () => {
    const t = quoteTotals(lines, "intra");
    expect(t.subtotal).toBe(3000000 + 540000 + 250000);
    expect(t.discount).toBe(27000);
    expect(t.taxable).toBe(t.subtotal - t.discount);
    expect(t.total).toBe(t.taxable + t.tax);
    expect(t.lines).toHaveLength(3);
  });

  it("splits GST into CGST + SGST in the same state, IGST otherwise", () => {
    const intra = quoteTotals(lines, "intra");
    expect(intra.cgst + intra.sgst).toBe(intra.tax);
    expect(intra.igst).toBe(0);
    const inter = quoteTotals(lines, "inter");
    expect(inter.igst).toBe(inter.tax);
    expect(inter.cgst + inter.sgst).toBe(0);
  });

  it("puts an odd paisa of GST in SGST", () => {
    const t = quoteTotals([{ quantity: 1, ratePaise: 1001, discountPercent: 0, gstRate: 18 }], "intra");
    expect(t.tax).toBe(180);
    const odd = quoteTotals([{ quantity: 1, ratePaise: 1006, discountPercent: 0, gstRate: 18 }], "intra");
    expect(odd.tax).toBe(181);
    expect(odd.cgst).toBe(90);
    expect(odd.sgst).toBe(91);
  });
});

describe("rupeesToPaise", () => {
  it("reads rupee amounts typed by staff", () => {
    expect(rupeesToPaise("1250")).toBe(125000);
    expect(rupeesToPaise("1,250.5")).toBe(125050);
    expect(rupeesToPaise("₹ 85.75")).toBe(8575);
    expect(rupeesToPaise("0")).toBe(0);
  });
  it("refuses anything else", () => {
    for (const bad of ["", "abc", "12.345", "-5", "1e3", "12."]) expect(rupeesToPaise(bad)).toBeNull();
  });
});

describe("readQuoteItems", () => {
  const row = (o: Partial<Record<string, string>>) => ({ it_kind: "goods", it_desc: "Laminate flooring", it_details: "", it_hsn: "4411", it_unit: "sq ft", it_qty: "100", it_rate: "95", it_disc: "", it_gst: "18", ...o });
  const toForm = (rows: Record<string, string>[]) => form(Object.fromEntries(Object.keys(rows[0]).map((k) => [k, rows.map((r) => r[k])])));

  it("reads valid rows and skips blank ones", () => {
    const { items, errors } = readQuoteItems(toForm([row({}), row({ it_desc: "", it_qty: "", it_rate: "" }), row({ it_kind: "service", it_desc: "Installation", it_hsn: "9954", it_qty: "100", it_rate: "25", it_disc: "10" })]));
    expect(errors).toEqual({});
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ kind: "goods", quantity: 100, ratePaise: 9500, discountPercent: 0, gstRate: 18, unit: "sq ft" });
    expect(items[1]).toMatchObject({ kind: "service", hsnSac: "9954", discountPercent: 10 });
  });

  it("reports problems against the row's position", () => {
    const { items, errors } = readQuoteItems(toForm([row({}), row({ it_qty: "0" }), row({ it_rate: "12.345", it_gst: "7" }), row({ it_disc: "150" })]));
    expect(items).toHaveLength(1);
    expect(Object.keys(errors)).toEqual(["it_1", "it_2", "it_3"]);
    expect(errors.it_2).toContain("rate");
    expect(errors.it_2).toContain("GST rate");
    expect(errors.it_3).toContain("discount");
  });

  it("keeps up to 3 decimals of quantity", () => {
    expect(readQuoteItems(toForm([row({ it_qty: "182.4567" })])).items[0].quantity).toBe(182.457);
  });
});

describe("measurements", () => {
  const r = (o: Partial<MeasurementRow>): MeasurementRow => ({ area: "Room", length: null, width: null, height: null, unit: "ft", quantity: 1, note: "", ...o });

  it("works out areas in square feet from any unit", () => {
    expect(rowAreaSqFt(r({ length: 12, width: 10 }))).toBe(120);
    expect(rowAreaSqFt(r({ length: 144, width: 12, unit: "in" }))).toBeCloseTo(12, 6);
    expect(rowAreaSqFt(r({ length: 1, width: 1, unit: "m" }))).toBeCloseTo(10.7639, 3);
    expect(rowAreaSqFt(r({ length: 100, width: 100, unit: "cm" }))).toBeCloseTo(10.7639, 3);
    expect(rowAreaSqFt(r({ length: 4, width: 7, quantity: 3 }))).toBe(84);
    expect(rowAreaSqFt(r({ length: 12 }))).toBeNull();
    expect(totalAreaSqFt([r({ length: 12, width: 10 }), r({ length: 5 }), r({ length: 4, width: 5, quantity: 2 })])).toBe(160);
  });

  it("formats sizes for display", () => {
    expect(sizeText(r({ length: 12, width: 10.5, unit: "ft" }))).toBe("12 × 10.5 ft");
    expect(sizeText(r({}))).toBe("");
    expect(fmtNum(182.456)).toBe("182.46");
    expect(fmtNum(1234567)).toBe("12,34,567");
  });

  it("reads the measurement rows of the request form", () => {
    const { rows, errors } = readMeasurements(
      form({
        m_area: ["Living room", "", "Bedroom", "Balcony", "Hall"],
        m_length: ["14", "", "12.5", "-3", ""],
        m_width: ["12", "", "", "4", ""],
        m_height: ["", "", "", "", ""],
        m_unit: ["ft", "ft", "m", "ft", "yards"],
        m_qty: ["1", "1", "2", "1", "1.5"],
        m_note: ["", "", "", "", ""],
      }),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ area: "Living room", length: 14, width: 12, height: null, unit: "ft", quantity: 1, note: "" });
    expect(rows[1]).toMatchObject({ area: "Bedroom", length: 12.5, width: null, unit: "m", quantity: 2 });
    expect(Object.keys(errors)).toEqual(["m_3", "m_4"]); // negative size; fractional count
  });

  it("names unnamed rows and needs a size or a note", () => {
    const { rows, errors } = readMeasurements(form({ m_area: ["", "Store room"], m_length: ["8", ""], m_width: ["6", ""], m_height: ["", ""], m_unit: ["ft", "ft"], m_qty: ["", ""], m_note: ["", ""] }));
    expect(rows).toEqual([{ area: "Area 1", length: 8, width: 6, height: null, unit: "ft", quantity: 1, note: "" }]);
    expect(errors).toEqual({ m_1: "Add at least one size, or a note" });
  });

  it("reads stored measurements safely", () => {
    expect(parseMeasurements('[{"area":"A","length":1,"width":2,"height":null,"unit":"ft","quantity":1,"note":""}]')).toHaveLength(1);
    expect(parseMeasurements("not json")).toEqual([]);
    expect(parseMeasurements('{"area":"A"}')).toEqual([]);
  });
});

describe("labels", () => {
  it("builds quotation references", () => {
    expect(quoteRef("QT-100001", 2)).toBe("QT-100001-2");
  });

  it("guesses the project type from where the customer came from", () => {
    expect(guessProjectType("sofa-cleaning-fabric-sofa-cleaning")).toBe("commercial_cleaning");
    expect(guessProjectType("curtains-blinds roller-blind")).toBe("curtains_blinds");
    expect(guessProjectType("wallpaper")).toBe("wallpaper");
    expect(guessProjectType("carpets wool-carpet")).toBe("flooring");
    expect(guessProjectType("sofas l-shaped-sofa")).toBe("custom_furniture");
    expect(guessProjectType("wallpaper-wall-decor")).toBe("wallpaper");
    expect(guessProjectType("more-for-interiors-cleaning-equipment")).toBe("bulk_order");
    expect(guessProjectType("home-furniture-mattresses")).toBe("custom_furniture");
    expect(guessProjectType("")).toBe("");
    for (const k of ["custom_furniture", "bulk_order", "commercial_cleaning", "flooring", "wallpaper", "curtains_blinds", "installation"]) expect(PROJECT_TYPES[k]).toBeDefined();
  });
});
