import { NextResponse, type NextRequest } from "next/server";
import { siteLock } from "@/lib/site-lock";

/**
 * Runs before every page.
 *
 * 1. Refuses large requests on pages that have no file uploads, before anything is read. Only admin, bookings and
 *    quotation requests take photos and documents; every other form is tiny.
 * 2. AI copy: keeps the site private during the staff trial (src/lib/site-lock.ts).
 */
const UPLOAD_PAGES = /^\/(?:admin(?:\/|$)|book-a-service(?:\/|$)|booking\/|request-a-quote(?:\/|$)|quote\/)/;
const WEBHOOK = "/api/webhooks/whatsapp";
/** These check a secret or signature of their own; the services that call them can't type a password. */
const OWN_SECRET = new Set([WEBHOOK, "/api/webhooks/razorpay", "/api/cron/automation"]);

/** Looking at a product picture. The picture service fetches these itself, without a password. Never a form or an action. */
const isPicture = (req: NextRequest, path: string) =>
  (req.method === "GET" || req.method === "HEAD") && (path === "/_next/image" || /^\/(?:demo-photos|uploads)\/[^%]+\.(?:jpe?g|png|webp|avif|svg)$/i.test(path));

const tooLarge = (path: string, h: Headers) =>
  !UPLOAD_PAGES.test(path) && (/^\d{7,}$/.test(h.get("content-length") ?? "") || (h.has("transfer-encoding") && path !== WEBHOOK));

const plain = (text: string, status: number, headers: Record<string, string> = {}) =>
  new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...headers } });

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (tooLarge(path, req.headers)) return plain("This request is too large.", 413);
  if (OWN_SECRET.has(path) || isPicture(req, path)) return NextResponse.next();
  const lock = siteLock(req.headers.get("authorization"), req.headers.get("host"));
  if (lock === "ask") return plain("This is a private trial website. Please enter the staff password.", 401, { "WWW-Authenticate": 'Basic realm="Private staff trial", charset="UTF-8"' });
  if (lock === "shut") return plain("This website is not open yet.", 503);
  return NextResponse.next();
}

export const config = {
  matcher: [
    { source: "/((?!admin(?:/|$)|book-a-service(?:/|$)|booking/|request-a-quote(?:/|$)|quote/).*)", has: [{ type: "header", key: "content-length", value: "\\d{7,}" }] },
    // AI copy: the WhatsApp webhook may arrive in chunks; it stops reading at 512 KB itself (readCapped).
    { source: "/((?!admin(?:/|$)|book-a-service(?:/|$)|booking/|request-a-quote(?:/|$)|quote/|api/webhooks/whatsapp$).*)", has: [{ type: "header", key: "transfer-encoding" }] },
    // Everything except program files and the three addresses with a secret of their own.
    { source: "/((?!_next/static/|api/webhooks/whatsapp$|api/webhooks/razorpay$|api/cron/automation$).*)" },
  ],
};
