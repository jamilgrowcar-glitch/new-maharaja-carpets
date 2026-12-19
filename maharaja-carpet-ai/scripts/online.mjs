/**
 * Looks after the online shop (Supabase) from your own computer. The secret settings are read from the file
 * ".env.online" in this folder, which is never uploaded to GitHub.
 *
 *   npm run online:setup      first time: makes the tables, copies products, services, texts and settings from the
 *                             shop on this computer, makes the private file store, and makes your admin sign-in
 *   npm run online:password   a new password for a staff member who can't sign in any more
 *   npm run online:backup     saves everything online (database and files) in backups/online-<date>
 *   npm run online:restore -- <folder>   puts such a backup back; asks first, because it replaces what is online
 *
 * The shop on this computer is only read, never changed.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import readline from "node:readline/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { checkOwnDatabase } from "./db-guard.mjs";

const pg = createRequire(createRequire(import.meta.url).resolve("@prisma/adapter-pg"))("pg");

// Every table is named here, so that a new table can't be copied with customers' details by accident.
const LEAVE_OUT = `ActivityLog Address Booking BookingEvent BookingPhoto BookingSlotUsage Cart CartItem Invoice LoginAttempt Order
  OrderEvent OrderItem PasswordReset Payment PaymentWebhookEvent Quotation QuotationItem QuoteContact QuoteEvent QuoteFile
  QuoteRequest SalesQuotation SalesQuotationEvent SalesQuotationItem Session StockMovement User UserRole WishlistItem`.split(/\s+/);
const COPY = `Announcement BookingBlackout BookingSlot Brand Campaign Category Coupon Faq Product ProductImage ProductSpec
  ProductVariant Project ProjectImage QuotationSetting QuoteCatalogItem QuoteGroup Role SalesQuotationTemplate Sequence Service
  ServiceCategory SiteContent SiteSetting _CampaignToCategory _CampaignToProduct _CategoryToCoupon _CouponToProduct`.split(/\s+/);

class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };
const say = (m) => console.log(m);

/* ---------------- Settings ---------------- */

const file = process.env.ONLINE_ENV ?? ".env.online";
if (existsSync(file)) dotenv.config({ path: file, override: true, quiet: true });
const need = (k) => process.env[k]?.trim() || stop(`${k} is missing in the file ${file}. See VERCEL-GUIDE.md.`);

/** Port 6543 is for the website. This work needs the same address on port 5432 (the "session pooler"). */
function address() {
  let u;
  try {
    u = new URL(need("DATABASE_URL"));
  } catch (e) {
    if (e instanceof Stop) throw e;
    stop("DATABASE_URL could not be read. Use a database password with only letters and numbers, or copy the address again.");
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) stop("DATABASE_URL must start with postgresql://");
  if (u.password.includes("YOUR-PASSWORD")) stop("Put your own database password in DATABASE_URL, in place of [YOUR-PASSWORD].");
  for (const k of ["pgbouncer", "sslmode", "connection_limit"]) u.searchParams.delete(k);
  if (u.port === "6543") u.port = "5432";
  return u;
}
const here = (u) => ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);

async function connect() {
  const u = address();
  const ca = process.env.DATABASE_CA_CERT?.replaceAll("\\n", "\n").trim();
  const c = new pg.Client({ connectionString: u.toString(), ssl: here(u) ? undefined : ca ? { ca } : { rejectUnauthorized: false }, connectionTimeoutMillis: 20_000 });
  c.on("error", () => {});
  try {
    await c.connect();
  } catch (e) {
    stop(`The database could not be reached: ${e.message}\nCheck DATABASE_URL and the database password.`);
  }
  return c;
}

/* ---------------- Files ---------------- */

const bucket = () => process.env.SUPABASE_BUCKET?.trim() || "shop-files";
async function storage(method, where, body, headers = {}) {
  const key = need("SUPABASE_SECRET_KEY");
  if (key.startsWith("sb_publishable_")) stop("SUPABASE_SECRET_KEY holds the publishable key. Use the secret key (it starts with sb_secret_).");
  const auth = key.startsWith("sb_") ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
  return fetch(`${need("SUPABASE_URL").replace(/\/+$/, "")}/storage/v1/${where}`, { method, body, headers: { ...auth, ...headers }, signal: AbortSignal.timeout(60_000) });
}
const json = (method, where, data) => storage(method, where, JSON.stringify(data), { "Content-Type": "application/json" });
const TYPES = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", avif: "image/avif", pdf: "application/pdf" };

async function makeStore() {
  let r = await storage("GET", `bucket/${bucket()}`);
  if (!r.ok) {
    const made = await json("POST", "bucket", { id: bucket(), name: bucket(), public: false });
    if (!made.ok) stop(`The file store could not be made (${made.status}): ${(await made.text()).slice(0, 200)}\nCheck SUPABASE_URL and SUPABASE_SECRET_KEY.`);
    r = await storage("GET", `bucket/${bucket()}`);
  }
  if (!r.ok || (await r.json()).public !== false) stop(`The file store "${bucket()}" is not private. Open it in Supabase > Storage and switch "Public bucket" off, then run this again.`);
}

async function putFile(name, data) {
  const r = await storage("POST", `object/${bucket()}/${name}`, data, { "Content-Type": TYPES[name.split(".").pop()] ?? "application/octet-stream", "x-upsert": "true" });
  if (!r.ok) stop(`The file ${name} could not be sent (${r.status}): ${(await r.text()).slice(0, 200)}`);
}

async function listFiles(prefix = "") {
  const found = [];
  for (let offset = 0; ; offset += 500) {
    const r = await json("POST", `object/list/${bucket()}`, { prefix, limit: 500, offset, sortBy: { column: "name", order: "asc" } });
    if (!r.ok) stop(`The list of files could not be read (${r.status}).`);
    const page = await r.json();
    for (const x of page) {
      const name = prefix ? `${prefix}/${x.name}` : x.name;
      if (x.id === null) found.push(...(await listFiles(name)));
      else found.push(name);
    }
    if (page.length < 500) return found;
  }
}

const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []);

/** Can a stranger get a file without the key? Must be "no" before anything else happens. */
async function strangerTest() {
  const name = "quotation/00000000000000000000000000000000.png";
  await putFile(name, Buffer.from("test"));
  const open = await fetch(`${need("SUPABASE_URL").replace(/\/+$/, "")}/storage/v1/object/public/${bucket()}/${name}`);
  const back = await storage("GET", `object/authenticated/${bucket()}/${name}`);
  const same = back.ok && (await back.text()) === "test";
  await json("DELETE", `object/${bucket()}`, { prefixes: [name] });
  if (open.ok) stop("A stranger could open a private file. Nothing more was sent. Make the bucket private in Supabase > Storage.");
  if (!same) stop("A test file could not be read back from the file store.");
}

/* ---------------- Tables ---------------- */

async function shape(c) {
  const cols = {};
  for (const r of (await c.query("select table_name t, column_name c, data_type k from information_schema.columns where table_schema = 'public' order by ordinal_position")).rows) (cols[r.t] ??= {})[r.c] = r.k;
  delete cols._prisma_migrations;
  const links = (await c.query("select conrelid::regclass::text a, confrelid::regclass::text b from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace")).rows.map((r) => [r.a.replaceAll('"', ""), r.b.replaceAll('"', "")]);
  // A table comes after the tables it points to.
  const order = [];
  const add = (t, seen = []) => {
    if (order.includes(t) || seen.includes(t)) return;
    for (const [a, b] of links) if (a === t && b !== t) add(b, [...seen, t]);
    order.push(t);
  };
  Object.keys(cols).sort().forEach((t) => add(t));
  return { cols, order };
}

/** Replaces the content of the given tables. Works inside the caller's transaction: all of it, or nothing. */
async function fill(c, data, { cols, order }) {
  const tables = order.filter((t) => t in data);
  for (const t of [...tables].reverse()) await c.query(`delete from "${t}"`);
  for (const t of tables) {
    const rows = data[t];
    if (!rows.length) continue;
    const unknown = Object.keys(rows[0]).filter((k) => !(k in cols[t]));
    if (unknown.length) stop(`The table ${t} has something this version doesn't know: ${unknown.join(", ")}. Nothing was copied.`);
    const names = Object.keys(rows[0]).map((k) => `"${k}"`).join(", ");
    await c.query(`insert into "${t}" (${names}) select ${names} from json_populate_recordset(null::"${t}", $1::json)`, [JSON.stringify(rows)]);
    const n = Number((await c.query(`select count(*) n from "${t}"`)).rows[0].n);
    if (n !== rows.length) stop(`${t}: ${rows.length} rows sent but ${n} arrived. Nothing was copied.`);
  }
  // New rows get the next free number.
  for (const t of tables) {
    const s = (await c.query("select case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = 'id' and column_default like 'nextval%') then pg_get_serial_sequence($2, 'id') end s", [t, `"${t}"`])).rows[0].s;
    if (s) await c.query(`select setval($1, coalesce((select max("id") from "${t}"), 1), exists (select 1 from "${t}"))`, [s]);
  }
}

/** SQLite keeps yes/no as 1/0 and times in several ways; PostgreSQL wants true/false and one way. */
function convert(v, kind) {
  if (v === null) return null;
  if (kind === "boolean") return Boolean(v);
  if (kind.startsWith("timestamp")) {
    const d = new Date(typeof v === "number" || typeof v === "bigint" ? Number(v) : /Z$|[+-]\d\d:\d\d$/.test(v) ? v : `${v.replace(" ", "T")}Z`);
    if (Number.isNaN(d.getTime())) stop(`A date could not be read: ${v}`);
    return d.toISOString().slice(0, -1);
  }
  return typeof v === "bigint" ? Number(v) : v;
}

async function readLocal(shopFolder, wanted, { cols }) {
  const dbFile = process.env.LOCAL_DATABASE ?? path.join(shopFolder, "prisma", "dev.db");
  if (!existsSync(dbFile)) stop(`The shop's database was not found: ${path.resolve(dbFile)}`);
  const { DatabaseSync } = await import("node:sqlite");
  const local = new DatabaseSync(dbFile, { readOnly: true });
  try {
    const names = local.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name <> '_prisma_migrations'").all().map((t) => t.name);
    const unknown = names.filter((t) => !COPY.includes(t) && !LEAVE_OUT.includes(t));
    if (unknown.length) stop(`New table(s) in the shop: ${unknown.join(", ")}. Add them to COPY or LEAVE_OUT in scripts/online.mjs.`);
    const data = {};
    for (const t of wanted) {
      if (!names.includes(t) || !cols[t]) stop(`The table ${t} is missing. Is ${path.resolve(shopFolder)} the folder of your shop?`);
      data[t] = local.prepare(`select * from "${t}"`).all().map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, convert(v, cols[t][k] ?? "")])));
    }
    const own = names.includes("SalesQuotation") ? Number(local.prepare('select (select count(*) from "SalesQuotation") + (select count(*) from "QuoteContact") n').get().n) : 0;
    return { data, own };
  } finally {
    local.close();
  }
}

/* ---------------- Asking ---------------- */

async function ask(question, hidden = false) {
  if (!process.stdin.isTTY) stop("This needs someone at the keyboard. Run it in a terminal window.");
  if (!hidden) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const a = await rl.question(question);
    rl.close();
    return a.trim();
  }
  process.stdout.write(question);
  return new Promise((done, fail) => {
    let text = "";
    const key = (s) => {
      for (const ch of s) {
        if (ch === "\r" || ch === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", key);
          process.stdout.write("\n");
          return done(text);
        }
        if (ch === "\u0003") {
          process.stdin.setRawMode(false);
          process.stdout.write("\n");
          return fail(new Stop("Stopped."));
        }
        if (ch === "\b" || ch === "\u007f") {
          if (text) process.stdout.write("\b \b");
          text = text.slice(0, -1);
        } else if (ch >= " ") {
          text += ch;
          process.stdout.write("*");
        }
      }
    };
    process.stdin.setRawMode(true);
    process.stdin.setEncoding("utf8");
    process.stdin.resume();
    process.stdin.on("data", key);
  });
}

async function emailAndPassword() {
  let email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD ?? "";
  while (!/^\S+@\S+\.\S+$/.test(email)) email = (await ask("Email address for the admin sign-in: ")).toLowerCase();
  while (password.length < 12) {
    const first = await ask("Choose a password, 12 characters or more (shown as stars): ", true);
    if (first.length < 12) say("That is too short. Use 12 characters or more.");
    else if ((await ask("Type it once more: ", true)) !== first) say("The two were not the same. Please try again.");
    else password = first;
  }
  return { email, hash: await bcrypt.hash(password, 12) };
}

/* ---------------- The four jobs ---------------- */

async function setup() {
  const shopFolder = process.argv[3] ?? process.env.SHOP_FOLDER ?? path.join("..", "new maharaja");
  say("1 of 5  Making the tables in Supabase...");
  const c = await connect();
  try {
    const mine = await checkOwnDatabase(c);
    if (!mine.ok) stop(mine.why);
    const m = spawnSync(process.execPath, [path.join("node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { encoding: "utf8", env: { ...process.env, DATABASE_URL: address().toString() } });
    if (m.status !== 0) stop(`The tables could not be made.\n${`${m.stdout}\n${m.stderr}`.replaceAll(address().password, "*****").trim().slice(-800)}`);
    const s = await shape(c);
    const open = (await c.query("select count(*)::int n from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity and relname <> '_prisma_migrations'")).rows[0].n;
    if (open) stop(`${open} table(s) have no Row Level Security. Nothing was copied.`);
    const used = (await c.query('select (select count(*) from "Order") + (select count(*) from "User") + (select count(*) from "Booking") + (select count(*) from "QuoteRequest") + (select count(*) from "SalesQuotation") n')).rows[0].n;
    if (Number(used)) stop("The online shop already has accounts, orders or quotations, so nothing was copied over it.");

    say("2 of 5  Making the private file store and testing that strangers can't open it...");
    await makeStore();
    await strangerTest();

    say("3 of 5  Copying your pictures...");
    const { data, own } = await readLocal(shopFolder, COPY, s);
    const pictures = [...walk(path.join(shopFolder, "public", "uploads")).map((f) => [f, path.join(shopFolder, "public")]), ...walk(path.join(shopFolder, "storage", "quotation")).map((f) => [f, path.join(shopFolder, "storage")])];
    for (const [f, root] of pictures) await putFile(path.relative(root, f).replaceAll("\\", "/"), readFileSync(f));
    say(`        ${pictures.length} pictures copied.`);
    say("4 of 5  Copying products, services, texts and settings...");
    // Order, invoice and quotation numbers start from 1 online; Google stays out until you allow it in Admin > SEO.
    data.Sequence = data.Sequence.filter((r) => r.key.startsWith("roles-"));
    data.SiteSetting.forEach((r) => (r.allowIndexing = false));
    const { email, hash } = await emailAndPassword();
    await c.query("begin");
    try {
      await fill(c, data, s);
      const role = (await c.query(`select "id" from "Role" where "name" = 'Super Admin'`)).rows[0] ?? stop("The role Super Admin is missing.");
      const user = (await c.query(`insert into "User" ("name", "email", "kind", "passwordHash", "createdAt", "updatedAt") values ('Administrator', $1, 'staff', $2, now() at time zone 'utc', now() at time zone 'utc') returning "id"`, [email, hash])).rows[0];
      await c.query('insert into "UserRole" ("userId", "roleId") values ($1, $2)', [user.id, role.id]);
      await c.query("commit");
    } catch (e) {
      await c.query("rollback");
      throw e;
    }
    say(`        ${data.Product.length} products, ${data.Service.length} services, ${data.QuoteCatalogItem.length} quotation items.`);
    say("5 of 5  Your admin sign-in is ready.");

    say("\nDone. Left out on purpose: customers, staff accounts, orders, bookings and quotations.");
    if (own) say(`NOTE: ${own} quotations and quotation customers on this computer were NOT copied.`);
  } finally {
    await c.end();
  }
}

async function password() {
  const c = await connect();
  try {
    const mine = await checkOwnDatabase(c);
    if (!mine.ok) stop(mine.why);
    const { email, hash } = await emailAndPassword();
    await c.query("begin");
    const r = await c.query(`update "User" set "passwordHash" = $2, "mustChangePassword" = false, "updatedAt" = now() at time zone 'utc' where "email" = $1 and "kind" = 'staff' returning "id"`, [email, hash]);
    if (r.rows[0]) await c.query('delete from "Session" where "userId" = $1', [r.rows[0].id]);
    // AI copy: also clears two-step sign-in, for someone who lost their phone and their recovery codes.
    if (r.rows[0] && (await c.query(`select to_regclass('"StaffMfa"') as t`)).rows[0].t) await c.query('delete from "StaffMfa" where "userId" = $1', [r.rows[0].id]);
    await c.query("commit");
    if (!r.rows[0]) stop("There is no staff account with this email address. Nothing was changed.");
    say("The password was changed, and this person was signed out everywhere.");
  } finally {
    await c.end();
  }
}

async function backup() {
  const c = await connect();
  const dir = path.join("backups", `online-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}`);
  try {
    const { cols, order } = await shape(c);
    const data = {};
    // One moment in time for all tables, also when customers are ordering meanwhile.
    await c.query("begin isolation level repeatable read read only");
    for (const t of order) data[t] = (await c.query(`select row_to_json(x)::text r from "${t}" x`)).rows.map((r) => JSON.parse(r.r));
    await c.query("commit");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "database.json.gz"), gzipSync(JSON.stringify({ made: new Date().toISOString(), tables: Object.keys(cols).length, data })));
    const names = await listFiles();
    for (const n of names) {
      const r = await storage("GET", `object/authenticated/${bucket()}/${n}`);
      if (!r.ok) stop(`The file ${n} could not be read (${r.status}). This backup is NOT complete.`);
      const to = path.join(dir, "files", ...n.split("/"));
      if (!path.resolve(to).startsWith(path.resolve(dir))) stop(`Strange file name: ${n}`);
      mkdirSync(path.dirname(to), { recursive: true });
      writeFileSync(to, Buffer.from(await r.arrayBuffer()));
    }
    const rows = Object.values(data).reduce((s, x) => s + x.length, 0);
    say(`Backup saved in ${path.resolve(dir)}\n${rows} rows from ${order.length} tables, and ${names.length} files.`);
    say("It holds customers' names and addresses. Keep it somewhere safe and never put it on GitHub.");
  } finally {
    await c.end();
  }
}

async function restore() {
  const dir = process.argv[3] ?? stop("Which backup? For example: npm run online:restore -- backups/online-2026-12-31-20-00-00");
  const saved = path.join(dir, "database.json.gz");
  if (!existsSync(saved)) stop(`There is no backup in ${path.resolve(dir)}`);
  const { made, data } = JSON.parse(gunzipSync(readFileSync(saved)).toString("utf8"));
  say(`Backup of ${made}, ${(statSync(saved).size / 1024).toFixed(0)} KB.`);
  say("Everything in the online shop now (orders, customers, products) will be REPLACED by this backup.");
  if (process.env.YES_REPLACE !== "1" && (await ask('Type REPLACE to go on, or press Enter to stop: ')) !== "REPLACE") stop("Nothing was changed.");
  const c = await connect();
  try {
    const mine = await checkOwnDatabase(c);
    if (!mine.ok) stop(mine.why);
    const s = await shape(c);
    const missing = Object.keys(data).filter((t) => !s.cols[t]);
    if (missing.length) stop(`Table(s) missing online: ${missing.join(", ")}. Nothing was changed.`);
    await makeStore();
    await c.query("begin");
    try {
      await fill(c, data, s);
      await c.query("commit");
    } catch (e) {
      await c.query("rollback");
      throw e;
    }
    const root = path.join(dir, "files");
    const files = walk(root);
    for (const f of files) await putFile(path.relative(root, f).replaceAll("\\", "/"), readFileSync(f));
    say(`Done: ${Object.values(data).reduce((n, x) => n + x.length, 0)} rows and ${files.length} files are back.`);
  } finally {
    await c.end();
  }
}

const job = { setup, password, backup, restore }[process.argv[2]];
try {
  if (!job) stop("Use: npm run online:setup, online:password, online:backup or online:restore");
  await job();
} catch (e) {
  console.error(`\n${e instanceof Stop ? e.message : `Something went wrong: ${e.message}`}`);
  process.exitCode = 1;
}
