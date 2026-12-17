import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { amountInWords, DELIVERY_GST_RATE, lineAmounts } from "@/lib/order-math";
import { gstIncluded } from "@/lib/money";
import { stateCode } from "@/lib/india";
import type { Invoice, Order, OrderItem } from "@/generated/prisma/client";

/**
 * GST invoice as a PDF (A4). Built from the order and invoice records, which hold
 * everything as it was at the time of purchase.
 * The built-in PDF fonts cannot show "₹", so amounts are written as "Rs.".
 */

const FOREST = rgb(0.192, 0.333, 0.282);
const CHARCOAL = rgb(0.145, 0.157, 0.153);
const STONE = rgb(0.42, 0.42, 0.4);
const LINE = rgb(0.85, 0.83, 0.79);
const RED = rgb(0.6, 0.11, 0.11);

/** Keeps only characters the standard PDF fonts can draw. */
export function clean(s: string) {
  return s
    .replace(/₹/g, "Rs.")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/×/g, "x")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

const rs = (paise: number) => `Rs. ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" });

export function wrap(text: string, font: PDFFont, size: number, width: number) {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= width) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

export async function buildInvoicePdf(order: Order & { items: OrderItem[] }, invoice: Invoice) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${invoice.number}`);
  doc.setAuthor(clean(invoice.sellerName));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28;
  const H = 841.89;
  const M = 40;

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const text = (s: string, x: number, yy: number, opts: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" } = {}) => {
    const size = opts.size ?? 9;
    const f = opts.f ?? font;
    const t = clean(s);
    const xx = opts.align === "right" ? x - f.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y: yy, size, font: f, color: opts.color ?? CHARCOAL });
  };

  const isTax = Boolean(invoice.sellerGstin);

  // Header
  text(invoice.sellerName || "Seller", M, y - 4, { size: 18, f: bold, color: FOREST });
  text(isTax ? "TAX INVOICE" : "INVOICE", W - M, y - 4, { size: 14, f: bold, align: "right" });
  y -= 22;
  for (const l of wrap(invoice.sellerAddress || "Business address not set", font, 9, 300)) {
    text(l, M, y);
    y -= 12;
  }
  text(invoice.sellerGstin ? `GSTIN: ${invoice.sellerGstin}` : "GSTIN: not set in store settings", M, y);
  y -= 12;
  if (invoice.sellerState) {
    text(`State: ${invoice.sellerState} (code ${stateCode(invoice.sellerState)})`, M, y);
    y -= 12;
  }

  // Invoice details (right column)
  let ry = H - M - 26;
  const meta: [string, string][] = [
    ["Invoice no.", invoice.number],
    ["Invoice date", date(invoice.issuedAt)],
    ["Order no.", order.number],
    ["Order date", date(order.placedAt)],
  ];
  for (const [k, v] of meta) {
    text(k, W - M - 170, ry, { color: STONE });
    text(v, W - M, ry, { f: bold, align: "right" });
    ry -= 13;
  }
  y = Math.min(y, ry) - 10;

  if (order.isTest) {
    page.drawRectangle({ x: M, y: y - 26, width: W - 2 * M, height: 26, color: rgb(1, 0.95, 0.95), borderColor: RED, borderWidth: 1 });
    text("TEST ORDER: paid with a test payment. No money was received. Not valid for tax purposes.", M + 10, y - 17, { f: bold, color: RED, size: 9 });
    y -= 38;
  }

  // Buyer
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: LINE });
  y -= 16;
  text("Bill to / Ship to", M, y, { f: bold, color: FOREST, size: 10 });
  text("Place of supply", W / 2 + 20, y, { f: bold, color: FOREST, size: 10 });
  y -= 14;
  const buyer = [
    order.buyerCompany || order.shipName,
    order.buyerCompany ? `Attn: ${order.shipName}` : "",
    order.shipLine1,
    order.shipLine2,
    order.shipLandmark ? `Near ${order.shipLandmark}` : "",
    `${order.shipCity}, ${order.shipState} ${order.shipPincode}`,
    `Phone: ${order.shipPhone}`,
    order.buyerGstin ? `GSTIN: ${order.buyerGstin}` : "",
  ].filter(Boolean);
  let by = y;
  for (const l of buyer) for (const w of wrap(l, font, 9, W / 2 - M - 10)) {
    text(w, M, by);
    by -= 12;
  }
  text(`${order.shipState} (code ${stateCode(order.shipState)})`, W / 2 + 20, y);
  const taxLabel = order.taxType === "intra" ? "CGST + SGST (same state)" : order.taxType === "inter" ? "IGST (different state)" : "GST (business state not set)";
  text(`Tax: ${taxLabel}`, W / 2 + 20, y - 12, { color: STONE });
  y = by - 12;

  // Items table
  const cols = [
    { h: "#", x: M, w: 16 },
    { h: "Item", x: M + 18, w: 170 },
    { h: "HSN", x: M + 192, w: 44 },
    { h: "Qty", x: M + 240, w: 30, r: true },
    { h: "Rate", x: M + 276, w: 56, r: true },
    { h: "Taxable", x: M + 336, w: 60, r: true },
    { h: "GST %", x: M + 400, w: 32, r: true },
    { h: "GST", x: M + 436, w: 38, r: true },
    { h: "Amount", x: W - M, w: 0, r: true },
  ];
  const header = () => {
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 18, color: rgb(0.96, 0.94, 0.91) });
    for (const c of cols) text(c.h, c.r ? c.x + c.w : c.x + 2, y, { f: bold, size: 8, align: c.r ? "right" : "left" });
    y -= 20;
  };
  header();

  // A coupon is shown on the invoice before GST, as the law asks for discounts: rate × quantity − discount = taxable value.
  const beforeDiscount = (it: OrderItem) => (it.discountPaise > 0 ? lineAmounts(it).taxable : it.taxablePaise);
  const rows = order.items.map((it, i) => ({
    n: String(i + 1),
    name: `${it.name}${it.variantName ? ` - ${it.variantName}` : ""} (SKU ${it.sku})${it.isDemo ? " [demo listing]" : ""}${it.discountPaise > 0 ? ` - less discount ${num(beforeDiscount(it) - it.taxablePaise)}` : ""}`,
    hsn: it.hsnCode,
    qty: `${it.quantity}${it.unit !== "piece" ? ` ${it.unit}` : ""}`,
    rate: num(Math.round(beforeDiscount(it) / it.quantity)),
    taxable: num(it.taxablePaise),
    rateP: `${it.gstRate}%`,
    tax: num(it.taxPaise),
    total: num(it.totalPaise),
  }));
  if (order.deliveryPaise > 0) {
    const dTax = gstIncluded(order.deliveryPaise, DELIVERY_GST_RATE);
    rows.push({ n: String(rows.length + 1), name: "Delivery charges", hsn: "", qty: "1", rate: num(order.deliveryPaise - dTax), taxable: num(order.deliveryPaise - dTax), rateP: `${DELIVERY_GST_RATE}%`, tax: num(dTax), total: num(order.deliveryPaise) });
  }

  for (const r of rows) {
    const nameLines = wrap(r.name, font, 8, cols[1].w - 4);
    const h = Math.max(1, nameLines.length) * 11 + 6;
    if (y - h < 170) {
      page = doc.addPage([W, H]);
      y = H - M;
      header();
    }
    text(r.n, cols[0].x + 2, y, { size: 8 });
    nameLines.forEach((l, i) => text(l, cols[1].x + 2, y - i * 11, { size: 8 }));
    text(r.hsn, cols[2].x + 2, y, { size: 8 });
    const vals = [r.qty, r.rate, r.taxable, r.rateP, r.tax, r.total];
    vals.forEach((v, i) => {
      const c = cols[i + 3];
      text(v, c.x + c.w, y, { size: 8, align: "right" });
    });
    y -= h;
    // Divider just under this row's last line, clear of the next row's text.
    page.drawLine({ start: { x: M, y: y + 12 }, end: { x: W - M, y: y + 12 }, thickness: 0.4, color: LINE });
  }

  // Totals
  y -= 8;
  const discount = order.items.reduce((s, it) => s + beforeDiscount(it) - it.taxablePaise, 0);
  const totals: [string, string, boolean?][] = [];
  if (discount > 0) totals.push(["Value before discount", rs(order.taxablePaise + discount)], [`Less discount (${order.couponCode})`, `- ${rs(discount)}`]);
  totals.push(["Taxable value", rs(order.taxablePaise)]);
  if (order.taxType === "intra") {
    totals.push(["CGST", rs(order.cgstPaise)], ["SGST", rs(order.sgstPaise)]);
  } else if (order.taxType === "inter") {
    totals.push(["IGST", rs(order.igstPaise)]);
  } else {
    totals.push(["GST", rs(order.taxPaise)]);
  }
  totals.push(["Total", rs(order.totalPaise), true]);
  for (const [k, v, strong] of totals) {
    text(k, W - M - 210, y, { f: strong ? bold : font, size: strong ? 11 : 9 });
    text(v, W - M, y, { f: strong ? bold : font, size: strong ? 11 : 9, align: "right", color: strong ? FOREST : CHARCOAL });
    y -= strong ? 18 : 13;
  }
  for (const l of wrap(`Amount in words: ${amountInWords(order.totalPaise)}`, font, 9, W - 2 * M)) {
    text(l, M, y, { color: STONE });
    y -= 12;
  }

  y -= 10;
  text(`Payment: ${order.paymentStatus === "paid" ? `received${order.paidAt ? ` on ${date(order.paidAt)}` : ""}` : "not received"}`, M, y);
  y -= 12;
  if (!isTax) {
    text("The seller's GSTIN is not set in store settings, so this is not a tax invoice.", M, y, { color: RED });
    y -= 12;
  }
  text("This is a computer-generated invoice.", M, Math.max(y - 10, M), { size: 8, color: STONE });

  return doc.save();
}
