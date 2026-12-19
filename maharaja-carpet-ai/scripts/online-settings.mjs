/**
 * Asks for the Supabase settings one by one, checks them, and saves them in ".env.online" (never uploaded to GitHub).
 * Then it offers to start "npm run online:setup". Nothing typed here is shown or sent anywhere except to Supabase.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import dotenv from "dotenv";

process.chdir(path.join(import.meta.dirname, ".."));
const pg = createRequire(createRequire(import.meta.url).resolve("@prisma/adapter-pg"))("pg");
const FILE = ".env.online";
const say = (m = "") => console.log(m);

if (!process.stdin.isTTY) {
  console.error("Run this in a terminal window.");
  process.exit(1);
}

/** Pasting works with Ctrl+V or the right mouse button. Secrets are shown as stars. */
function ask(question, hidden) {
  process.stdout.write(question);
  return new Promise((done) => {
    let text = "";
    const finish = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.off("data", key);
      process.stdout.write("\n");
    };
    const key = (s) => {
      for (const ch of s.replace(/\u001b\[[0-9;?]*[A-Za-z~]/g, "")) {
        if (ch === "\r" || ch === "\n") {
          if (!text.trim()) continue;
          finish();
          return done(text.trim().replace(/^["']|["']$/g, ""));
        }
        if (ch === "\u0003") {
          finish();
          say("Stopped. Nothing was saved.");
          process.exit(1);
        }
        if (ch === "\b" || ch === "\u007f") {
          if (text) process.stdout.write("\b \b");
          text = text.slice(0, -1);
        } else if (ch >= " ") {
          text += ch;
          process.stdout.write(hidden ? "*" : ch);
        }
      }
    };
    process.stdin.setRawMode(true);
    process.stdin.setEncoding("utf8");
    process.stdin.resume();
    process.stdin.on("data", key);
  });
}

async function until(question, hidden, read) {
  for (;;) {
    const r = await read(await ask(question, hidden));
    if (typeof r === "object") return r.ok;
    say(`   ${r}\n`);
  }
}

if (existsSync(FILE)) {
  const old = dotenv.parse(readFileSync(FILE));
  const other = process.argv[2] && !process.argv[2].includes(new URL(old.SUPABASE_URL || "https://none").hostname);
  if (old.SUPABASE_SECRET_KEY && !other && (await ask(`${FILE} is already filled in. Type YES to replace it: `, false)) !== "YES") process.exit(0);
}

say("\nFour questions. Copy each answer from Supabase, paste it here (right mouse button or Ctrl+V), and press Enter.\n");

const readSite = (t) => {
  const m = /^(?:https:\/\/)?([a-z0-9]{15,30})\.supabase\.co/.exec(t);
  return m ? { ok: m[1] } : "That is not a project URL. It looks like https://abcdefghijkl.supabase.co";
};
// The project URL is not a secret, so it may also be given when starting: node scripts/online-settings.mjs https://abcd.supabase.co
const given = process.argv[2] ? readSite(process.argv[2]) : "";
const site = given.ok ?? (await until("1 of 4  Project URL (Connect window, like https://abcd.supabase.co):\n> ", false, readSite));
if (given.ok) say(`1 of 4  Project URL: already filled in (https://${site}.supabase.co)`);
const address = await until("\n2 of 4  Transaction pooler address (Connect window, starts with postgresql://):\n> ", true, (t) => {
  const m = /^postgres(?:ql)?:\/\/(postgres\.[a-z0-9]+):.*@([a-z0-9.-]+\.pooler\.supabase\.com):(\d+)\/(\w+)/.exec(t);
  if (!m) return "That is not the pooler address. Choose Connect > Transaction pooler, and copy the whole line.";
  if (m[1] !== `postgres.${site}`) return "This address belongs to a different project than the URL in question 1.";
  if (!m[2].includes("ap-south-1")) return "This project is not in Mumbai. Make a project with the region Mumbai (ap-south-1), then start again.";
  return { ok: { user: m[1], host: m[2], name: m[4] } };
});

const database = await until("\n3 of 4  Your database password (shown as stars):\n> ", true, async (t) => {
  if (/^postgres(ql)?:/.test(t)) return "That is the long address again. Here only the database password is needed, the one you chose for this project.";
  if (t.startsWith("sb_")) return "That is a key, not the database password. The key comes in question 4.";
  const url = `postgresql://${address.user}:${encodeURIComponent(t)}@${address.host}:6543/${address.name}`;
  say("   Trying it...");
  const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20_000 });
  c.on("error", () => {});
  try {
    await c.connect();
    await c.query("select 1");
    say("   The database answers.");
    return { ok: url };
  } catch (e) {
    if (/password|authentication/i.test(e.message)) return "Supabase says the password is wrong. Try again, or use Reset database password in Supabase.";
    return `The database did not answer: ${e.message.replaceAll(t, "***")}`;
  } finally {
    await c.end().catch(() => {});
  }
});

const key = await until("\n4 of 4  Secret key (Settings > API Keys, starts with sb_secret_, shown as stars):\n> ", true, async (t) => {
  if (t.startsWith("sb_publishable_")) return "That is the publishable key. Copy the one that starts with sb_secret_.";
  if (!/^(sb_secret_|eyJ)\S+$/.test(t)) return "That is not a secret key, perhaps something copied earlier. Copy the key that starts with sb_secret_";
  say("   Trying it...");
  try {
    const r = await fetch(`https://${site}.supabase.co/storage/v1/bucket`, { headers: t.startsWith("sb_") ? { apikey: t } : { apikey: t, Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return `Supabase did not accept this key (${r.status}). Copy it again.`;
    say("   The file store answers.");
    return { ok: t };
  } catch {
    return "The file store did not answer. Check your internet and try again.";
  }
});

writeFileSync(FILE, `# Secret. Never share this file or put it on GitHub.\nDATABASE_URL="${database}"\nSUPABASE_URL="https://${site}.supabase.co"\nSUPABASE_SECRET_KEY="${key}"\n`);
say(`\nAll four are right, and saved in ${FILE}.\n`);

if (/^y/i.test(await ask("Copy your shop to Supabase now? Type yes or no: ", false))) {
  say();
  process.exitCode = spawnSync(process.execPath, [path.join("scripts", "online.mjs"), "setup"], { stdio: "inherit" }).status ?? 1;
  say("\nThe helper is finished. Don't type anything more here: what you type now would be visible.");
} else say("Later, run: npm run online:setup");
