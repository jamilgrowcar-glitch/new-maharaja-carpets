/** What is different on Vercel and Supabase: PostgreSQL, locked tables, files in private storage, small requests. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { cleanUp, pg, tmp } from "./harness";
import { startFakeStorage } from "./fake-storage";
import { GET as uploads } from "@/app/uploads/[...path]/route";
import { startLogin, takeTurn } from "@/lib/auth";
import { preparePhotos, readPhoto, writePhoto } from "@/lib/booking-photos";
import { listProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";
import { noteWrongCode, tooManyWrongCodes } from "@/lib/coupons";
import { db, inTurn } from "@/lib/db";
import { connectionOptions } from "@/lib/db-connection";
import { getFile, putFile, removeFile } from "@/lib/file-store";
import { changeStock, nextSequence } from "@/lib/orders";
import { prepareQuoteFiles } from "@/lib/quote-files";
import { deleteUploadedFile, saveProductImage } from "@/lib/uploads";

const KEY = "sb_secret_only_for_this_test";
const photo = async (w = 60, h = 40) => new File([new Uint8Array(await sharp({ create: { width: w, height: h, channels: 3, background: "#a33" } }).jpeg().toBuffer())], "sofa.jpg", { type: "image/jpeg" });
let store: Awaited<ReturnType<typeof startFakeStorage>>;
let productId: number;

beforeAll(async () => {
  store = await startFakeStorage(KEY);
  const c = await db.category.create({ data: { name: "Carpets", slug: "carpets" } });
  productId = (await db.product.create({ data: { name: "Royal Persian Carpet", slug: "royal", sku: "RP-1", categoryId: c.id, priceType: "fixed", pricePaise: 100, displayPricePaise: 100, stock: 5, isPublished: true } })).id;
});
afterAll(async () => {
  await store.stop();
  await db.$disconnect();
  await cleanUp();
});

describe("Database", () => {
  it("has Row Level Security on every table, and visitors of Supabase's Data API get nothing", async () => {
    const open = await pg.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(open.rows).toEqual([]);
    for (const visitor of ["anon", "authenticated"]) {
      for (const table of ["User", "Session", "Order", "QuoteContact", "SiteSetting"]) {
        await expect(pg.exec(`BEGIN; SET LOCAL ROLE ${visitor}; SELECT * FROM "${table}" LIMIT 1;`)).rejects.toThrow(/permission denied/);
        await pg.exec("ROLLBACK");
      }
    }
  });

  it("finds words whatever the capitals, as before", async () => {
    for (const q of ["royal", "ROYAL persian", "rp-1", "CARPETS"]) {
      expect((await listProducts({ q }, parseFilters({}))).products.map((p) => p.id), q).toEqual([productId]);
    }
  });

  it("gives new rows their own number after the ready-made lists", async () => {
    const last = (await db.quoteCatalogItem.aggregate({ _max: { id: true } }))._max.id!;
    const made = await db.quoteCatalogItem.create({ data: { groupId: 1, name: "New carpet" } });
    expect(made.id).toBe(last + 1);
    await db.quoteCatalogItem.delete({ where: { id: made.id } });
  });

  it("keeps very large quotation totals exact", async () => {
    const big = 1_000_00_00_000_00 - 1; // almost Rs. 1,000 crore, in paise
    const q = await db.salesQuotation.create({ data: { number: "BIG-1", baseNumber: "BIG-1", date: "2026-12-17", validUntil: "2026-12-31", customerName: "Test", totalPaise: big } });
    expect((await db.salesQuotation.findUniqueOrThrow({ where: { id: q.id } })).totalPaise).toBe(big);
    expect((await db.salesQuotation.aggregate({ _sum: { totalPaise: true } }))._sum.totalPaise).toBe(big);
  });

  it("adds up orders beyond Rs. 2.14 crore", async () => {
    const order = (n: number) => ({ number: `O-${n}`, accessToken: `t${n}`, customerName: "T", email: "t@example.com", phone: "9800000000", shipName: "T", shipPhone: "9", shipLine1: "x", shipCity: "Kolkata", shipState: "West Bengal", shipPincode: "700014", subtotalPaise: 2_000_000_000, taxablePaise: 2_000_000_000, taxPaise: 0, totalPaise: 2_000_000_000, taxType: "cgst_sgst", sellerState: "West Bengal" });
    await db.order.createMany({ data: [order(1), order(2)] });
    expect((await db.order.aggregate({ _sum: { totalPaise: true } }))._sum.totalPaise).toBe(4_000_000_000);
    await db.order.deleteMany({});
  });

  it("never sells the same last pieces twice", async () => {
    const one = () => db.$transaction(async (tx) => changeStock(tx, { productId, variantId: null }, -1, { reason: "order" }));
    const r = await Promise.all(Array.from({ length: 12 }, one));
    expect(r.filter(Boolean)).toHaveLength(5);
    expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(0);
  });

  it("gives every invoice its own number, without gaps", async () => {
    const r = await Promise.all(Array.from({ length: 15 }, () => db.$transaction((tx) => nextSequence(tx, "invoice:TEST"))));
    expect([...r].sort((a, b) => a - b)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it("takes the waiting lock in the database, so it also works between copies of the website", async () => {
    await inTurn("shop", async (tx) => {
      const held = await tx.$queryRaw<{ n: number }[]>`select count(*)::int n from pg_locks where locktype = 'advisory' and classid = 727 and granted`;
      expect(held[0].n).toBe(1);
    });
    expect((await pg.query<{ n: number }>("select count(*)::int n from pg_locks where locktype = 'advisory'")).rows[0].n).toBe(0);
  });

  it("puts everything back when one step fails", async () => {
    await expect(db.$transaction(async (tx) => {
      await tx.brand.create({ data: { name: "Half", slug: "half" } });
      throw new Error("stop");
    })).rejects.toThrow("stop");
    expect(await db.brand.count({ where: { slug: "half" } })).toBe(0);
  });
});

describe("Limits counted in the database", () => {
  it("allows five tries on a password, also when 20 arrive together", async () => {
    const r = await Promise.all(Array.from({ length: 20 }, () => startLogin("customer", "a@example.com", "10.0.0.1")));
    expect(r.filter((x) => x !== null)).toHaveLength(5);
  });
  it("limits forms and coupon codes per connection", async () => {
    const r = await Promise.all(Array.from({ length: 14 }, () => takeTurn("quote", "10.0.0.2")));
    expect(r.filter(Boolean)).toHaveLength(10);
    for (let i = 0; i < 10; i++) {
      expect(await tooManyWrongCodes("10.0.0.3")).toBe(false);
      await noteWrongCode("10.0.0.3");
    }
    expect(await tooManyWrongCodes("10.0.0.3")).toBe(true);
    expect(await tooManyWrongCodes("10.0.0.4")).toBe(false);
  });
});

describe("Connection", () => {
  const at = "postgresql://postgres.abc:pw@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=disable";
  it("is always encrypted to another computer, and checks the certificate when it has one", () => {
    expect(connectionOptions(at).ssl).toEqual({ rejectUnauthorized: false });
    expect(connectionOptions(at).connectionString).not.toMatch(/sslmode|pgbouncer/);
    process.env.DATABASE_CA_CERT = "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----";
    expect(connectionOptions(at).ssl).toEqual({ ca: "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----", rejectUnauthorized: true });
    delete process.env.DATABASE_CA_CERT;
  });
  it("never repeats the password in an error", () => {
    for (const bad of ["postgresql://u:geheim@ho st:99999/x", "mysql://u:geheim@h/x"]) {
      let said = "";
      try {
        connectionOptions(bad);
      } catch (e) {
        said = String(e);
      }
      expect(said).not.toBe("");
      expect(said).not.toContain("geheim");
    }
  });
});

describe("Files", () => {
  const online = (on: boolean) => {
    if (on) Object.assign(process.env, { SUPABASE_URL: `${store.url}/`, SUPABASE_SECRET_KEY: KEY });
    else {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SECRET_KEY;
    }
  };
  const show = (url: string) => uploads(new Request(`http://x${url}`), { params: Promise.resolve({ path: url.split("/").slice(2) }) });

  for (const where of ["on this computer", "in Supabase"] as const) {
    it(`keeps, shows and deletes pictures ${where}`, async () => {
      online(where === "in Supabase");
      store.buckets.set("shop-files", { public: false });
      const url = await saveProductImage(await photo());
      expect(existsSync(path.join(tmp, "public", url))).toBe(where === "on this computer");
      expect(store.files.has(`shop-files${url}`)).toBe(where === "in Supabase");
      const r = await show(url);
      expect([r.status, r.headers.get("content-type")]).toEqual([200, "image/webp"]);
      expect((await sharp(Buffer.from(await r.arrayBuffer())).metadata()).width).toBe(60);
      await deleteUploadedFile(url);
      expect((await show(url)).status).toBe(404);

      const [p] = await preparePhotos([await photo()], 6);
      const name = await writePhoto(7, p);
      expect((await readPhoto(7, name))?.length).toBe(p.data.length);
      expect(await readPhoto(8, name)).toBeNull();
      // A customer's photo can't be had through the address of the public pictures.
      expect((await show(`/uploads/../bookings/7/${name}`)).status).toBe(404);
      expect((await fetch(`${store.url}/storage/v1/object/public/shop-files/bookings/7/${name}`)).status).toBe(400);
      online(false);
    });
  }

  it("refuses names that try to leave their folder", async () => {
    for (const bad of ["../.env", "uploads/../../.env", "bookings/1/../../x.webp", "/etc/passwd", "uploads/secret/1-000000000000.webp", "bookings/1/a.html"]) {
      await expect(putFile(bad, Buffer.from("x")), bad).rejects.toThrow();
      expect(await getFile(bad), bad).toBeNull();
      await removeFile(bad);
    }
  });

  it("says so when the storage does not answer, and never falls back to Vercel's own disk", async () => {
    online(true);
    store.state.broken = true;
    await expect(saveProductImage(await photo())).rejects.toThrow("could not be stored just now");
    store.state.broken = false;
    online(false);
    process.env.VERCEL = "1";
    await expect(saveProductImage(await photo())).rejects.toThrow("could not be stored just now");
    delete process.env.VERCEL;
  });

  it("keeps one form under what Vercel accepts", async () => {
    const pdf = (mb: number) => new File([new Uint8Array(Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(mb * 1024 * 1024)]))], "plan.pdf", { type: "application/pdf" });
    await expect(prepareQuoteFiles([pdf(2.1), pdf(2.1)], 10)).rejects.toThrow("more than 4 MB");
    expect(await prepareQuoteFiles([pdf(1.5), pdf(2)], 10)).toHaveLength(2);
    await expect(preparePhotos([pdf(4.1)], 6)).rejects.toThrow("more than 4 MB");
  });
});
