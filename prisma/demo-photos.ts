/**
 * Gives the DEMO products real photos (run: npm run db:demo-photos).
 *
 * - Photos come from Unsplash under the Unsplash License (free for commercial use):
 *   https://unsplash.com/license. The list, with photographers, is in prisma/demo-photos.json.
 * - Files are saved in public/demo-photos and credited in public/demo-photos/CREDITS.md.
 * - Only products that still have the original demo drawings are changed, so photos
 *   chosen in Admin → Products are never overwritten. Safe to run again.
 * - These are representative photos, not pictures of your actual stock.
 *   Replace them with your own product photos in admin.
 */
import "dotenv/config";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

type Entry = { product: string; photos: { src: string; page: string; by: string }[] };

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const db = new PrismaClient({
  adapter: url.startsWith("mysql") ? new PrismaMariaDb(url) : new PrismaBetterSqlite3({ url }),
});

const DIR = path.join(process.cwd(), "public", "demo-photos");
const MAX_BYTES = 3 * 1024 * 1024;
const slugify = (t: string) =>
  t.toLowerCase().replace(/&/g, "and").replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const exists = (p: string) => stat(p).then(() => true, () => false);

async function download(src: string, file: string) {
  if (!/^photo-[\w-]+$/.test(src)) throw new Error(`Unexpected photo id ${src}`);
  const target = path.join(DIR, file);
  if (await exists(target)) return "kept";
  // Square 1200 px JPEG, cropped to the most interesting area.
  const res = await fetch(`https://images.unsplash.com/${src}?w=1200&h=1200&fit=crop&crop=entropy&fm=jpg&q=72`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${src}`);
  const buf = Buffer.from(await res.arrayBuffer());
  // Must really be a JPEG (starts with FF D8 FF) and a sensible size.
  if (buf.length > MAX_BYTES || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) throw new Error(`Not a JPEG: ${src}`);
  await writeFile(target, buf);
  return "downloaded";
}

async function main() {
  const entries: Entry[] = JSON.parse(await readFile(path.join(process.cwd(), "prisma", "demo-photos.json"), "utf8"));
  await mkdir(DIR, { recursive: true });

  // 1. Download (a few at a time)
  const jobs = entries.flatMap((e) => e.photos.map((p, k) => ({ src: p.src, file: `${slugify(e.product)}-${k + 1}.jpg` })));
  let downloaded = 0;
  for (let i = 0; i < jobs.length; i += 6) {
    const results = await Promise.all(jobs.slice(i, i + 6).map((j) => download(j.src, j.file)));
    downloaded += results.filter((r) => r === "downloaded").length;
  }

  // 2. Credits file (attribution is not required by the licence, but it is good practice)
  const credits = [
    "# Demo product photos",
    "",
    "Representative photos for the demo listings, from [Unsplash](https://unsplash.com), used under the",
    "[Unsplash License](https://unsplash.com/license): free for commercial use, no permission needed.",
    "They do not show your actual stock. Replace them with your own photos in Admin > Products.",
    "",
    "| File | Photographer | Source |",
    "|---|---|---|",
    ...entries.flatMap((e) =>
      e.photos.map((p, k) => `| ${slugify(e.product)}-${k + 1}.jpg | ${p.by.replace(/\|/g, "/")} | https://unsplash.com/photos/${p.page} |`),
    ),
    "",
  ].join("\n");
  await writeFile(path.join(DIR, "CREDITS.md"), credits, "utf8");

  // 3. Swap drawings for photos on untouched demo products
  let updated = 0;
  const skipped: string[] = [];
  for (const e of entries) {
    const slug = slugify(e.product);
    const product = await db.product.findUnique({ where: { slug }, include: { images: true } });
    if (!product || !product.isDemo) continue;
    const untouched = product.images.length > 0 && product.images.every((i) => i.url.startsWith("/media/demo/"));
    if (!untouched) {
      if (!product.images.some((i) => i.url.startsWith("/demo-photos/"))) skipped.push(product.name);
      continue;
    }
    await db.$transaction([
      db.productImage.deleteMany({ where: { productId: product.id } }),
      db.productImage.createMany({
        data: e.photos.map((_, k) => ({
          productId: product.id,
          url: `/demo-photos/${slug}-${k + 1}.jpg`,
          alt: `${product.name}, representative photo ${k + 1}`,
          sortOrder: k,
        })),
      }),
    ]);
    updated++;
  }

  console.log(`Photos downloaded: ${downloaded} (already present: ${jobs.length - downloaded}).`);
  console.log(`Demo products given photos: ${updated}.`);
  if (skipped.length) console.log(`Left alone because their photos were changed in admin: ${skipped.join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
