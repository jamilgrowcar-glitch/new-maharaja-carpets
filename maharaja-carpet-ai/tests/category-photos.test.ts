import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { categoryPhoto, categoryPhotoSlugs } from "@/lib/category-photos";

describe("category photos", () => {
  const credits = readFileSync(path.join(process.cwd(), "public/demo-photos/CREDITS.md"), "utf8");

  it.each(categoryPhotoSlugs)("%s has a photo that exists and is credited", (slug) => {
    const url = categoryPhoto(slug)!;
    expect(existsSync(path.join(process.cwd(), "public", url))).toBe(true);
    expect(credits).toContain(`| ${path.basename(url)} |`);
  });

  it("gives nothing for a category without a fitting photo", () => {
    expect(categoryPhoto("home-furniture-mattresses")).toBeNull();
    expect(categoryPhoto("constructor")).toBeNull();
  });
});
