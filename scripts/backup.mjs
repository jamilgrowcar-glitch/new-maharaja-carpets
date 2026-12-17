/**
 * npm run backup
 *
 * Copies everything that cannot be recreated into one dated folder:
 *   database.db   the whole database (safe to run while the website is open)
 *   uploads/      product photos, project photos and the logo
 *   storage/      customers' private photos and drawings
 *
 * Folders go into ./backups, or into BACKUP_DIR if that is set. Nothing is ever deleted or overwritten.
 * The backup contains customers' personal details: keep it private.
 */
import "dotenv/config";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("file:")) {
  console.error("This command only backs up the SQLite database. DATABASE_URL must start with \"file:\".");
  process.exit(1);
}
const database = path.resolve(url.slice("file:".length));
if (!existsSync(database)) {
  console.error(`Database not found: ${database}`);
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const target = path.join(path.resolve(process.env.BACKUP_DIR || "backups"), stamp);
mkdirSync(path.dirname(target), { recursive: true });
mkdirSync(target); // stops here if this folder already exists

// better-sqlite3 comes with the database adapter, so it is found through that package.
const require = createRequire(createRequire(import.meta.url).resolve("@prisma/adapter-better-sqlite3"));
const Database = require("better-sqlite3");
const open = (file) => new Database(file, { readonly: true, fileMustExist: true });

const source = open(database);
const copyPath = path.join(target, "database.db");
await source.backup(copyPath);
source.close();

// Check the copy before calling it a backup.
const copy = open(copyPath);
const health = copy.pragma("integrity_check", { simple: true });
const orders = copy.prepare('SELECT COUNT(*) AS n FROM "Order"').get().n;
copy.close();
if (health !== "ok") {
  rmSync(copyPath);
  console.error(`The copied database is damaged (${health}). No database backup was made.`);
  process.exit(1);
}

for (const [from, to] of [["public/uploads", "uploads"], ["storage", "storage"]]) {
  if (existsSync(from)) cpSync(from, path.join(target, to), { recursive: true });
}
console.log(`Backup finished and checked: ${target} (${orders} orders)`);
