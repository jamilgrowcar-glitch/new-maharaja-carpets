/**
 * npm run package:hostinger
 *
 * Makes the one file to upload to the server: hostinger/upload/maharaja-website.tar.gz
 * It holds the website and a starting copy of the database: products, photos, services, texts and settings,
 * WITHOUT customers, staff, passwords, orders, bookings or quotations. Nothing in this project is changed.
 * The starting copy is only used the first time. Later uploads update the website and leave the live data alone.
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

// Every table is named here, so that a new table can't be uploaded with customers' details by accident.
const LEAVE_OUT = `ActivityLog Address Booking BookingEvent BookingPhoto BookingSlotUsage Cart CartItem Invoice LoginAttempt Order
  OrderEvent OrderItem PasswordReset Payment PaymentWebhookEvent Quotation QuotationItem QuoteContact QuoteEvent QuoteFile
  QuoteRequest SalesQuotation SalesQuotationEvent SalesQuotationItem Session StockMovement User UserRole WishlistItem`.split(/\s+/);
const KEEP = `Announcement BookingBlackout BookingSlot Brand Campaign Category Coupon Faq Product ProductImage ProductSpec
  ProductVariant Project ProjectImage QuotationSetting QuoteCatalogItem QuoteGroup Role SalesQuotationTemplate Sequence Service
  ServiceCategory SiteContent SiteSetting _CampaignToCategory _CampaignToProduct _CategoryToCoupon _CouponToProduct
  _prisma_migrations`.split(/\s+/);

const fail = (message) => { console.error(message); process.exit(1); };
const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("file:") || !existsSync(path.resolve(url.slice(5)))) fail("The database was not found. Run this inside the project folder.");

const temp = mkdtempSync(path.join(os.tmpdir(), "maharaja-package-"));
const out = path.join(temp, "maharaja-website");
const starter = path.join(out, "hostinger", "starter");
try {
  const notCopied = (source) => {
    const p = path.relative(process.cwd(), source).replaceAll("\\", "/");
    return !(/^prisma\/[^/]*\.db/.test(p) || p === "src/generated" || p === "public/uploads" || p === "hostinger/upload");
  };
  for (const name of ["src", "prisma", "public", "scripts", "hostinger", "package.json", "package-lock.json", "next.config.ts",
    "postcss.config.mjs", "prisma.config.ts", "tsconfig.json", ".env.example", "README.md", "DEPLOYMENT.md"]) {
    cpSync(name, path.join(out, name), { recursive: true, filter: notCopied });
  }
  // The server needs Unix line endings in its scripts.
  for (const f of readdirSync(path.join(out, "hostinger")).filter((n) => n.endsWith(".sh"))) {
    const p = path.join(out, "hostinger", f);
    writeFileSync(p, readFileSync(p, "utf8").replaceAll("\r\n", "\n"));
  }

  mkdirSync(starter, { recursive: true });
  const require = createRequire(createRequire(import.meta.url).resolve("@prisma/adapter-better-sqlite3"));
  const Database = require("better-sqlite3");
  const live = new Database(path.resolve(url.slice(5)), { readonly: true, fileMustExist: true });
  await live.backup(path.join(starter, "database.db"));
  live.close();

  const db = new Database(path.join(starter, "database.db"));
  db.pragma("journal_mode = DELETE");
  db.pragma("foreign_keys = OFF");
  const tables = db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all().map((t) => t.name);
  const unknown = tables.filter((t) => !LEAVE_OUT.includes(t) && !KEEP.includes(t));
  if (unknown.length) fail(`New table(s) in the database: ${unknown.join(", ")}. Add them to LEAVE_OUT or KEEP in scripts/hostinger-package.mjs.`);
  const count = (t) => db.prepare(`select count(*) n from "${t}"`).get().n;
  const own = count("SalesQuotation") + count("QuoteContact");
  for (const t of LEAVE_OUT) db.prepare(`delete from "${t}"`).run();
  for (const t of LEAVE_OUT) db.prepare("delete from sqlite_sequence where name = ?").run(t);
  // Order, invoice, booking and quotation numbers start from 1 online.
  db.prepare("delete from Sequence where key not like 'roles-%'").run();
  // Hidden from Google until you switch it on in Admin > SEO.
  db.prepare("update SiteSetting set allowIndexing = 0").run();
  if (db.pragma("foreign_key_check").length) fail("The starting database is not complete. Nothing was made.");
  db.exec("vacuum"); // also wipes what was deleted out of the file itself
  if (db.pragma("integrity_check", { simple: true }) !== "ok") fail("The starting database is damaged. Nothing was made.");
  console.log(`Starting data: ${count("Product")} products, ${count("Service")} services, ${count("QuoteCatalogItem")} quotation items.`);
  console.log("Left out: customers, staff accounts, orders, bookings and quotations.");
  if (own) console.log(`NOTE: ${own} quotations and quotation customers made on this computer are NOT in the file.`);
  db.close();

  if (existsSync("public/uploads")) cpSync("public/uploads", path.join(starter, "uploads"), { recursive: true });
  if (existsSync("storage/quotation")) cpSync("storage/quotation", path.join(starter, "storage", "quotation"), { recursive: true });

  mkdirSync("hostinger/upload", { recursive: true });
  const file = path.resolve("hostinger/upload/maharaja-website.tar.gz");
  const made = path.join(temp, "maharaja-website.tar.gz");
  if (spawnSync("tar", ["-czf", made, "-C", temp, "maharaja-website"], { stdio: "inherit" }).status !== 0) fail("The file could not be made.");
  cpSync(made, file);
  console.log(`Ready to upload: ${file} (${(statSync(file).size / 1e6).toFixed(1)} MB)`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}