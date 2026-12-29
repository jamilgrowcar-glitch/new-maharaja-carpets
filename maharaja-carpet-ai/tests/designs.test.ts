import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN, DESIGNS, isDesign, toDesign } from "@/lib/designs";

const root = path.resolve(__dirname, "..");

describe("website designs", () => {
  it("keeps every known design", () => {
    for (const d of DESIGNS) expect(toDesign(d.id)).toBe(d.id);
  });

  it("falls back to the classic design when nothing or something unknown is stored", () => {
    for (const bad of [undefined, null, "", "ROYAL", "royal ", "x", 1]) {
      expect(toDesign(bad)).toBe(DEFAULT_DESIGN);
      expect(isDesign(bad)).toBe(false);
    }
  });

  it("has a computer and a phone picture for the admin page", () => {
    for (const d of DESIGNS) for (const kind of ["computer", "phone"]) expect(existsSync(path.join(root, "public/design-previews", `${d.id}-${kind}.webp`)), `${d.id} ${kind}`).toBe(true);
  });

  it("has colours for every new design and uses drawings that exist, never stock photos", () => {
    const css = readFileSync(path.join(root, "src/app/designs.css"), "utf8");
    for (const d of DESIGNS.filter((x) => x.id !== DEFAULT_DESIGN)) expect(css).toContain(`[data-design="${d.id}"] {\n  --color-forest:`);
    const shared = readFileSync(path.join(root, "src/components/home/designs/shared.tsx"), "utf8");
    const files = [...shared.matchAll(/drawing\("([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) expect(existsSync(path.join(root, "public/drawings", `${f}.svg`)), f).toBe(true);
    const home = path.join(root, "src/components");
    for (const f of readdirSync(home, { recursive: true, encoding: "utf8" }).filter((x) => /\.tsx?$/.test(x))) expect(readFileSync(path.join(home, f), "utf8"), f).not.toMatch(/demo-photos|unsplash/i);
  });
});