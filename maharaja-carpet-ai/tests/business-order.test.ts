import { describe, expect, it } from "vitest";
import { productCategories, serviceCategories } from "../prisma/seed-data";
import { questionsFor } from "../src/lib/booking-questions";
import { guessProjectType, PROJECT_TYPES } from "../src/lib/quote-labels";
import { CONTENT_FIELDS } from "../src/lib/content-defs";

describe("order of the business: flooring, blinds and carpets > installation and interiors > furniture > cleaning", () => {
  it("is used for services, products, quotations and the home page", () => {
    expect([...new Set(serviceCategories.map((c) => c.division))]).toEqual(["flooring", "installation", "furniture", "cleaning"]);
    expect(productCategories.slice(0, 3).map((c) => c.slug)).toEqual(["flooring", "curtains-blinds", "carpets-rugs"]);
    expect(productCategories.slice(-2).map((c) => c.slug)).toEqual(["office-furniture", "home-furniture"]);
    expect(Object.keys(PROJECT_TYPES)).toEqual(["flooring", "curtains_blinds", "wallpaper", "installation", "custom_furniture", "bulk_order", "commercial_cleaning", "other"]);
    expect([1, 2, 3, 4].map((n) => CONTENT_FIELDS[`home.solution${n}.title`].default)).toEqual(["Flooring, blinds and carpets", "Installation and interiors", "Furniture sale and repair", "Cleaning services"]);
  });

  it("each service in the flooring group asks its own questions and opens the right quotation form", () => {
    const g = "flooring-blinds-carpets";
    const keys = (s: string) => questionsFor(g, `installation-services-${s}`).map((q) => q.key);
    expect(keys("wooden-flooring-installation")).toContain("currentFloor");
    expect(keys("blind-installation")).toContain("windows");
    const guess = (s: string) => guessProjectType(`${g} installation-services-${s}`);
    expect(guess("wooden-flooring-installation")).toBe("flooring");
    expect(guess("carpet-supply-and-installation")).toBe("flooring");
    expect(guess("outdoor-decking-installation")).toBe("flooring");
    expect(guess("blind-installation")).toBe("curtains_blinds");
    expect(guess("motorised-curtain-installation")).toBe("curtains_blinds");
  });
});