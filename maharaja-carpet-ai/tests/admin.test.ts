import { describe, expect, it } from "vitest";
import { DEFAULT_ROLES, hasPermission, PERMISSION_GROUPS, PERMISSIONS, type Permission } from "../src/lib/permissions";
import { csvCell, fyStart, istRange, periodDays, resolvePeriod, rupees, toCsv } from "../src/lib/report-periods";
import { CONTENT_FIELDS, CONTENT_GROUPS, parseText } from "../src/lib/content-defs";

const role = (name: string) => new Set<string>(DEFAULT_ROLES.find((r) => r.name === name)!.permissions);

describe("roles and permissions", () => {
  it("lists every permission exactly once in the role editor", () => {
    const keys = PERMISSION_GROUPS.flatMap((g) => g.keys);
    expect([...keys].sort()).toEqual(Object.keys(PERMISSIONS).sort());
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("gives only Super Admin staff management", () => {
    for (const r of DEFAULT_ROLES) expect(hasPermission(new Set<string>(r.permissions), "users.manage")).toBe(r.name === "Super Admin");
  });
  it("keeps roles to their own work", () => {
    const no = (r: string, ...p: Permission[]) => p.forEach((x) => expect(hasPermission(role(r), x), `${r} ${x}`).toBe(false));
    no("Technician", "dashboard.view", "bookings.view", "orders.view", "customers.view");
    no("Content Manager", "orders.view", "customers.view", "payments.view", "settings.edit");
    no("Accounts Manager", "orders.edit", "products.edit", "content.edit");
    no("Inventory Manager", "products.edit", "customers.view", "reports.view");
    expect(hasPermission(role("Accounts Manager"), "payments.edit")).toBe(true);
    expect(hasPermission(role("Content Manager"), "seo.edit")).toBe(true);
  });
});

describe("report periods (India time)", () => {
  it("starts the financial year on 1 April", () => {
    expect(fyStart("2026-03-31")).toBe("2025-04-01");
    expect(fyStart("2026-04-01")).toBe("2026-04-01");
  });
  it("works out named periods", () => {
    const p = (k: string) => { const r = resolvePeriod(k, "2026-03-15"); return [r.from, r.to]; };
    expect(p("7d")).toEqual(["2026-03-09", "2026-03-15"]);
    expect(p("lastmonth")).toEqual(["2026-02-01", "2026-02-28"]);
    expect(p("fy")).toEqual(["2025-04-01", "2026-03-15"]);
    expect(p("lastfy")).toEqual(["2024-04-01", "2025-03-31"]);
    expect(p("nonsense")).toEqual(p("30d"));
  });
  it("accepts custom dates in either order and ignores bad ones", () => {
    expect(resolvePeriod("custom", "2026-03-15", "2026-02-10", "2026-01-01")).toMatchObject({ from: "2026-01-01", to: "2026-02-10" });
    expect(resolvePeriod("custom", "2026-03-15", "2026-02-31", "x")).toMatchObject({ from: "2026-02-14", to: "2026-03-15" });
  });
  it("covers whole India days", () => {
    const r = istRange({ from: "2026-03-01", to: "2026-03-01" });
    expect(r.gte.toISOString()).toBe("2026-02-28T18:30:00.000Z");
    expect(r.lt.toISOString()).toBe("2026-03-01T18:30:00.000Z");
    expect(periodDays({ from: "2026-03-01", to: "2026-03-31" })).toBe(31);
  });
});

describe("CSV export", () => {
  it("stops typed text from running as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@x")).toBe("'@x");
    expect(csvCell(-5)).toBe("-5");
  });
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(toCsv([["a", 1, null], ["b\nc", true, rupees(123456)]])).toBe('﻿a,1,\r\n"b\nc",true,1234.56\r\n');
  });
});

describe("website content", () => {
  it("has unique keys and standard texts that fit their limits", () => {
    const fields = CONTENT_GROUPS.flatMap((g) => g.sections.flatMap((s) => s.fields));
    expect(Object.keys(CONTENT_FIELDS)).toHaveLength(fields.length);
    for (const f of fields) expect(f.default.length, f.key).toBeLessThanOrEqual(f.max);
  });
  it("starts with unwritten policies", () => {
    for (const p of ["privacy", "terms", "shipping", "returns", "cancellation"]) expect(CONTENT_FIELDS[`policy.${p}`].default).toBe("");
  });
  it("turns typed text into paragraphs, headings and lists", () => {
    expect(parseText("## Hi\r\none\ntwo\n\n- a\n- b\nend")).toEqual([
      { type: "h", text: "Hi" }, { type: "p", text: "one\ntwo" }, { type: "ul", items: ["a", "b"] }, { type: "p", text: "end" },
    ]);
    expect(parseText("<script>x</script>")).toEqual([{ type: "p", text: "<script>x</script>" }]);
  });
});
