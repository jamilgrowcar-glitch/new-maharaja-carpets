import { describe, expect, it } from "vitest";
import { activeFilterCount, filtersToQuery, parseFilters } from "../src/lib/catalog-filters";
import { slugify } from "../src/lib/slug";

describe("parseFilters", () => {
  it("uses safe defaults for an empty address", () => {
    const f = parseFilters({});
    expect(f.sort).toBe("featured");
    expect(f.page).toBe(1);
    expect(activeFilterCount(f)).toBe(0);
  });
  it("reads every filter from the address", () => {
    const f = parseFilters({ brand: "a,b", material: "Teak", colour: ["Grey", "Blue"], min: "1000", max: "5000", install: "1", stock: "1", sort: "price-asc", page: "3" });
    expect(f.brands).toEqual(["a", "b"]);
    expect(f.colours).toEqual(["Grey", "Blue"]);
    expect([f.min, f.max, f.install, f.inStock, f.sort, f.page]).toEqual([1000, 5000, true, true, "price-asc", 3]);
    // 2 brands + 1 material + 2 colours + min + max + install + in stock
    expect(activeFilterCount(f)).toBe(9);
  });
  it("ignores nonsense and hostile values", () => {
    const f = parseFilters({ sort: "drop table", page: "-4", min: "abc", max: "-1", q: "x".repeat(500) });
    expect(f.sort).toBe("featured");
    expect(f.page).toBe(1);
    expect(f.min).toBeNull();
    expect(f.max).toBeNull();
    expect(f.q.length).toBe(80);
  });
});

describe("filtersToQuery", () => {
  it("round-trips and leaves out defaults", () => {
    const f = parseFilters({ brand: "a", sort: "name", page: "2" });
    expect(filtersToQuery(f)).toBe("?brand=a&sort=name&page=2");
    expect(parseFilters(Object.fromEntries(new URLSearchParams(filtersToQuery(f)))).brands).toEqual(["a"]);
    expect(filtersToQuery(parseFilters({}))).toBe("");
  });
  it("applies changes, e.g. resetting the page when a filter changes", () => {
    const f = parseFilters({ material: "SPC", page: "4" });
    expect(filtersToQuery(f, { page: 1 })).toBe("?material=SPC");
  });
});

describe("slugify", () => {
  it("makes clean web addresses", () => {
    expect(slugify("L-Shaped Sofas & Sets")).toBe("l-shaped-sofas-and-sets");
    expect(slugify("  Kids' Room  Wallpaper!! ")).toBe("kids-room-wallpaper");
    expect(slugify("Café Chairs")).toBe("cafe-chairs");
  });
});
