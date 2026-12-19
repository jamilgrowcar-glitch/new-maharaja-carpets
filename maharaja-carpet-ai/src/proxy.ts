/**
 * Refuses large requests on pages that have no file uploads, before anything is read.
 * Only admin, bookings and quotation requests take photos and documents; every other form is tiny.
 * It runs only for requests that announce 1 MB or more, or no size at all, so normal visits are not slowed down.
 */
export function proxy() {
  return new Response("This request is too large.", { status: 413 });
}

export const config = {
  matcher: [
    { source: "/((?!admin(?:/|$)|book-a-service(?:/|$)|booking/|request-a-quote(?:/|$)|quote/).*)", has: [{ type: "header", key: "content-length", value: "\\d{7,}" }] },
    // AI copy: the WhatsApp webhook may arrive in chunks; it stops reading at 512 KB itself (readCapped).
    { source: "/((?!admin(?:/|$)|book-a-service(?:/|$)|booking/|request-a-quote(?:/|$)|quote/|api/webhooks/whatsapp$).*)", has: [{ type: "header", key: "transfer-encoding" }] },
  ],
};
