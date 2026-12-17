/**
 * Loads DEMO products for testing the shop (run: npm run db:demo).
 * Every product is flagged isDemo and shows a "Demo listing" badge.
 * Remove them in Admin → Products → "Remove all demo products".
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { demoProducts } from "./demo-products";
import { lowestPrice } from "../src/lib/money";

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const db = new PrismaClient({
  adapter: url.startsWith("mysql") ? new PrismaMariaDb(url) : new PrismaBetterSqlite3({ url }),
});

const slugify = (t: string) =>
  t.toLowerCase().replace(/&/g, "and").replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const paise = (rupees?: number) => (rupees == null ? null : Math.round(rupees * 100));

async function main() {
  const brandA = await db.brand.upsert({ where: { slug: "demo-brand-a" }, update: {}, create: { name: "Demo Brand A", slug: "demo-brand-a" } });
  const brandB = await db.brand.upsert({ where: { slug: "demo-brand-b" }, update: {}, create: { name: "Demo Brand B", slug: "demo-brand-b" } });

  let created = 0;
  for (const [i, p] of demoProducts.entries()) {
    const slug = slugify(p.name);
    if (await db.product.findUnique({ where: { slug } })) continue; // keep any edits made in admin

    const category = await db.category.findUnique({ where: { slug: p.cat } });
    if (!category) {
      console.warn(`Skipped "${p.name}": category ${p.cat} not found.`);
      continue;
    }
    const sku = `DEMO-${String(i + 1).padStart(3, "0")}`;
    const priceType = p.quote ? "quote" : "fixed";
    const variants = (p.variants ?? []).map((v, j) => ({
      name: v.name,
      sku: `${sku}-${j + 1}`,
      colour: v.colour ?? "",
      size: v.size ?? "",
      pricePaise: paise(v.price),
      salePricePaise: paise(v.sale),
      stock: v.stock,
      isActive: true,
      sortOrder: j,
    }));
    const base = { pricePaise: paise(p.price), salePricePaise: paise(p.sale), priceType };

    await db.product.create({
      data: {
        name: p.name,
        slug,
        sku,
        categoryId: category.id,
        brandId: p.brand === "a" ? brandA.id : p.brand === "b" ? brandB.id : null,
        shortDescription: p.short,
        description: p.desc,
        material: p.material ?? "",
        colour: p.colour ?? "",
        dimensions: p.dimensions ?? "",
        size: p.size ?? "",
        thickness: p.thickness ?? "",
        installationAvailable: !!p.install,
        unit: p.unit ?? "piece",
        ...base,
        displayPricePaise: lowestPrice(base, variants),
        gstRate: 18,
        priceIncludesTax: true,
        stock: variants.length ? variants.reduce((s, v) => s + v.stock, 0) : (p.stock ?? 0),
        isFeatured: !!p.featured,
        isDemo: true,
        sortOrder: i,
        images: {
          create: [0, 1, 2].map((k) => ({
            url: `/media/demo/${p.img}-${(p.tone + k) % 4}.svg`,
            alt: `${p.name} (demo image ${k + 1})`,
            sortOrder: k,
          })),
        },
        variants: { create: variants },
        specs: { create: (p.specs ?? []).map(([label, value], k) => ({ label, value, sortOrder: k })) },
      },
    });
    created++;
  }
  console.log(`Demo products added: ${created} (already present ones were left unchanged).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
