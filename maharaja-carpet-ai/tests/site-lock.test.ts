import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { siteLock } from "@/lib/site-lock";
import { config, proxy } from "@/proxy";

const PASSWORD = "a-long-trial-password";
const basic = (p: string, user = "staff") => `Basic ${Buffer.from(`${user}:${p}`).toString("base64")}`;
const ask = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`https://trial.test${path}`, { headers }));
afterEach(() => vi.unstubAllEnvs());

describe("the lock on the trial site", () => {
  it("stays shut online when nothing is set, and opens only on purpose", () => {
    for (const host of ["trial.vercel.app", "localhost.evil.test", "127.0.0.1.evil.test", "", null]) {
      expect(siteLock(null, host, {}), String(host)).toBe("shut");
      expect(siteLock(null, host, { SITE_PUBLIC: "true" })).toBe("shut");
      expect(siteLock(null, host, { SITE_PUBLIC: "yes" })).toBe("open");
    }
    for (const host of ["localhost:3000", "127.0.0.1:3100", "[::1]:3000"]) expect(siteLock(null, host, {})).toBe("open");
  });
  it("stays shut with a password that is too short, even when that is typed", () => {
    expect(siteLock(basic("short"), "localhost", { SITE_LOCK_PASSWORD: "short" })).toBe("shut");
  });
  it("asks until the right password comes, also when SITE_PUBLIC was left on", () => {
    const env = { SITE_LOCK_PASSWORD: PASSWORD, SITE_PUBLIC: "yes" };
    for (const h of [null, "", "Basic", "Basic !!!", "Bearer x", basic(""), basic(PASSWORD + "x"), basic("पासवर्ड"), `Basic ${Buffer.from(PASSWORD).toString("base64")}`]) expect(siteLock(h, "localhost:3000", env)).toBe("ask");
    expect(siteLock(basic(PASSWORD), "x.test", env)).toBe("open");
    expect(siteLock(basic(PASSWORD, ""), "x.test", env)).toBe("open");
    expect(siteLock(basic("with:colon:inside:it"), "x.test", { SITE_LOCK_PASSWORD: "with:colon:inside:it" })).toBe("open");
  });
  it("covers pages, admin, forms and private files, but not calls with their own secret", () => {
    vi.stubEnv("SITE_LOCK_PASSWORD", PASSWORD);
    for (const p of ["/", "/admin", "/admin/login", "/shop", "/quote/Q1/file/1", "/sitemap.xml", "/robots.txt", "/api/other", "/api/cron/automation/x"]) {
      expect(ask(p).status, p).toBe(401);
      expect(ask(p, { authorization: basic(PASSWORD) }).status, p).toBe(200);
    }
    for (const p of ["/api/webhooks/whatsapp", "/api/webhooks/razorpay", "/api/cron/automation"]) expect(ask(p).status, p).toBe(200);
  });
  it("runs on every page and leaves out only program files and calls with their own secret", () => {
    const all = new RegExp(`^${config.matcher[2].source}$`);
    for (const p of ["/", "/admin", "/admin/ai/inbox", "/shop", "/api/other", "/uploadsx", "/quote/1/file/2", "/_next/image", "/uploads/a.webp", "/demo-photos/zzz", "/design-previews/x.html"]) expect(all.test(p), p).toBe(true);
    for (const p of ["/_next/static/a.js", "/api/cron/automation"]) expect(all.test(p), p).toBe(false);
  });
  it("shows product pictures, but nothing else under those addresses", () => {
    vi.stubEnv("SITE_LOCK_PASSWORD", PASSWORD);
    for (const p of ["/demo-photos/a.jpg", "/uploads/products/a.webp", "/_next/image?url=x"]) expect(ask(p).status, p).toBe(200);
    for (const p of ["/demo-photos/zzz", "/uploads/", "/demo-photos/%2e%2e%2fadmin.jpg", "/demo-photosx/a.jpg"]) expect(ask(p).status, p).toBe(401);
    for (const p of ["/demo-photos/a.jpg", "/uploads/a.webp", "/_next/image"]) expect(proxy(new NextRequest(`https://trial.test${p}`, { method: "POST", headers: { "next-action": "x" } })).status, p).toBe(401);
  });
  it("still refuses large requests on pages without uploads", () => {
    vi.stubEnv("SITE_LOCK_PASSWORD", PASSWORD);
    expect(ask("/shop", { "content-length": "1000000" }).status).toBe(413);
    expect(ask("/shop", { "transfer-encoding": "chunked" }).status).toBe(413);
    expect(ask("/admin/products", { "content-length": "4000000", authorization: basic(PASSWORD) }).status).toBe(200);
    expect(ask("/api/webhooks/whatsapp", { "transfer-encoding": "chunked" }).status).toBe(200);
  });
});
