import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanUp } from "./harness";
import { renderPage } from "./render";
import { db } from "@/lib/db";
import sitemap from "@/app/sitemap";
import ContactPage from "@/app/(site)/contact/page";
import * as category from "@/app/(site)/shop/[slug]/page";
import * as service from "@/app/(site)/services/[slug]/page";
import ServicesPage from "@/app/(site)/services/page";
import * as shop from "@/app/(site)/shop/page";

const data = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const at = (slug: string) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });

beforeAll(async () => {
  await db.siteSetting.create({ data: { id: 1, brandName: "Test </script><b>Shop", phone: "+91 98765 43210", addressLine: "1 Test Road", city: "Kolkata", state: "West Bengal", pincode: "700016", allowIndexing: true } });
  const top = await db.category.create({ data: { name: "Carpets", slug: "carpets", description: "Soft floors." } });
  const full = await db.category.create({ data: { name: "Wool", slug: "wool", parentId: top.id } });
  const demo = await db.category.create({ data: { name: "Silk", slug: "silk", parentId: top.id } });
  await db.product.create({ data: { name: "Real", slug: "real", sku: "R", categoryId: full.id, pricePaise: 100 } });
  await db.product.create({ data: { name: "Fake", slug: "fake", sku: "F", categoryId: demo.id, pricePaise: 100, isDemo: true } });
  await db.serviceCategory.create({ data: { name: "Carpet cleaning in Kolkata", slug: "carpet-cleaning", division: "cleaning", summary: "We clean." } });
});
afterAll(cleanUp);

describe("search engines", () => {
  it("get the shop's own address and services, and typed text can't break out", async () => {
    const html = await renderPage(await ContactPage());
    expect(html).not.toContain("</script><b>");
    const b = data(html).find((x) => x["@type"] === "HomeGoodsStore");
    expect(b).toMatchObject({ name: "Test </script><b>Shop", telephone: "+91 98765 43210", address: { streetAddress: "1 Test Road", addressLocality: "Kolkata", postalCode: "700016" } });
    expect(b.hasOfferCatalog.itemListElement[0].itemOffered.name).toBe("Carpet cleaning in Kolkata");
    // Nothing the shop has not said itself.
    for (const k of ["aggregateRating", "review", "priceRange", "openingHours", "foundingDate", "logo"]) expect(b).not.toHaveProperty(k);
    expect(data(html).find((x) => x["@type"] === "BreadcrumbList").itemListElement).toHaveLength(2);
  });
  it("see everything the shop supplies and fits", async () => {
    const html = await renderPage(await ServicesPage());
    for (const w of ["Coir mats and snake mats", "sun control film", "Vertical blinds and roller blinds", "in rolls and in tiles", "Wooden floors and SPC flooring", "wallpaper booklets", "new sofas made", "curtains, blinds and chairs"]) expect(html).toContain(w);
    expect(data(await renderPage(await ContactPage())).find((x) => x["@type"] === "HomeGoodsStore").knowsAbout).toHaveLength(9);
  });
  it("see the city in titles, once", async () => {
    expect((await category.generateMetadata(at("carpets"))).title).toBe("Carpets in Kolkata");
    expect((await service.generateMetadata(at("carpet-cleaning"))).title).toBe("Carpet cleaning in Kolkata");
    expect(await shop.generateMetadata()).toMatchObject({ title: "Carpet, Blind and Flooring Shop in Kolkata" });
  });
  it("skip ranges without real products", async () => {
    expect((await category.generateMetadata(at("silk"))).robots).toEqual({ index: false, follow: true });
    for (const s of ["wool", "carpets"]) expect((await category.generateMetadata(at(s))).robots).toBeUndefined();
    const urls = (await sitemap()).map((x) => new URL(x.url).pathname);
    expect(urls).toEqual(expect.arrayContaining(["/shop/carpets", "/shop/wool", "/product/real", "/services/carpet-cleaning"]));
    for (const u of ["/shop/silk", "/product/fake"]) expect(urls).not.toContain(u);
  });
  it("get no page list while listing is switched off", async () => {
    await db.siteSetting.update({ where: { id: 1 }, data: { allowIndexing: false } });
    // Settings are cached per request, so read as a new one.
    expect((await db.siteSetting.findUniqueOrThrow({ where: { id: 1 } })).allowIndexing).toBe(false);
    expect(await sitemap()).toEqual([]);
  });
});
