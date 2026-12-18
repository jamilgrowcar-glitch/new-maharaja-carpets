/**
 * Browser smoke check for a running copy of the site (never point it at the live shop).
 *
 *   node scripts/smoke-check.mjs http://localhost:3100 owner@example.test 'password'
 *
 * 1. Opens every public page it can reach from the home page (up to 400), on desktop and phone size, and reports
 *    error pages, browser errors and pages wider than the phone screen.
 * 2. Signs in to admin and opens every page in the admin menu (also the AI pages), with the same checks.
 * Exits with 1 when anything failed. It only reads pages and signs in; it submits no other form.
 */
import { createRequire } from "node:module";

// Playwright is not a dependency of the site; the computer running the check provides it.
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://localhost:3100", email, password] = process.argv.slice(2);
const MAX_PAGES = Number(process.env.SMOKE_MAX_PAGES ?? 400);
const problems = [];
const seen = new Set();

const browser = await chromium.launch();

async function check(page, url, label, phone) {
  const errors = [];
  const onError = (e) => errors.push(String(e.message ?? e));
  const onConsole = (m) => m.type() === "error" && !/favicon|Failed to load resource.*(404|401)/.test(m.text()) && errors.push(m.text());
  page.on("pageerror", onError);
  page.on("console", onConsole);
  let status = 0;
  try {
    const res = await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    status = res?.status() ?? 0;
  } catch (e) {
    errors.push(`navigation: ${e.message}`);
  }
  if (status >= 400) problems.push(`${label} ${url} → HTTP ${status}`);
  if (phone && status && status < 400) {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 2) problems.push(`${label} ${url} → ${wide}px wider than the phone screen`);
  }
  for (const e of errors) problems.push(`${label} ${url} → ${e.slice(0, 200)}`);
  page.off("pageerror", onError);
  page.off("console", onConsole);
  return status;
}

async function links(page) {
  return page.$$eval("a[href]", (as) => as.map((a) => a.href));
}

// 1. Public pages, desktop
const desktop = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const queue = [`${base}/`];
while (queue.length && seen.size < MAX_PAGES) {
  const url = queue.shift();
  if (seen.has(url)) continue;
  seen.add(url);
  const status = await check(desktop, url, "[public desktop]", false);
  if (status && status < 400) {
    for (const href of await links(desktop)) {
      const u = new URL(href);
      u.hash = "";
      const s = u.toString();
      if (u.origin === new URL(base).origin && !u.pathname.startsWith("/admin") && !/\.(pdf|csv|xlsx|jpg|png|webp)$/i.test(u.pathname) && !u.pathname.includes("/file/") && !seen.has(s)) queue.push(s);
    }
  }
}
const publicCount = seen.size;

// Phone size: a sample of the public pages
const phone = await browser.newPage({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
for (const url of [...seen].slice(0, 60)) await check(phone, url, "[public phone]", true);

// 2. Admin
let adminCount = 0;
if (email && password) {
  for (const [label, page, isPhone] of [["[admin desktop]", desktop, false], ["[admin phone]", phone, true]]) {
    await page.goto(`${base}/admin/login`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/admin/login"), { timeout: 30_000 }).catch(() => {}), page.click('button[type="submit"]')]);
    if (new URL(page.url()).pathname.startsWith("/admin/login")) {
      problems.push(`${label} could not sign in`);
      continue;
    }
    await page.goto(`${base}/admin`);
    const hrefs = [...new Set((await page.$$eval('nav[aria-label="Admin"] a[href^="/admin"], nav a[href^="/admin"]', (as) => as.map((a) => a.getAttribute("href")))).filter(Boolean))];
    // Pages inside closed menu sections are in the HTML too (hidden lists).
    for (const h of hrefs) {
      await check(page, `${base}${h}`, label, isPhone);
      adminCount++;
    }
  }
}

await browser.close();
console.log(`Public pages opened: ${publicCount} (desktop) + ${Math.min(60, publicCount)} (phone). Admin pages opened: ${adminCount}.`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(` - ${p}`);
  process.exit(1);
}
console.log("No problems found.");
