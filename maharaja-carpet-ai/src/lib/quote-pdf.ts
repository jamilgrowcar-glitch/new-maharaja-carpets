import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { amountInWords } from "@/lib/order-math";
import { clean, wrap } from "@/lib/invoice-pdf";
import { stateCode } from "@/lib/india";
import { formatYmd } from "@/lib/booking-dates";
import { fmtNum, parseMeasurements, rowAreaSqFt, sizeText } from "@/lib/quote-math";
import { PROJECT_TYPES, quoteRef } from "@/lib/quote-labels";
import type { SiteSettings } from "@/lib/settings";
import type { Quotation, QuotationItem, QuoteRequest } from "@/generated/prisma/client";

/**
 * Quotation as a PDF (A4), built from the stored quotation, its items and the request.
 * The built-in PDF fonts cannot show "₹", so amounts are written as "Rs.".
 */

const FOREST = rgb(0.192, 0.333, 0.282);
const GOLD = rgb(0.702, 0.541, 0.29);
const CHARCOAL = rgb(0.145, 0.157, 0.153);
const STONE = rgb(0.42, 0.42, 0.4);
const LINE = rgb(0.85, 0.83, 0.79);
const RED = rgb(0.6, 0.11, 0.11);
const SHADE = rgb(0.96, 0.94, 0.91);

const rs = (paise: number) => `Rs. ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateOf = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" });
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("en-IN", { maximumFractionDigits: 3 }));

export async function buildQuotationPdf(request: QuoteRequest, q: Quotation & { items: QuotationItem[] }, seller: SiteSettings) {
  const doc = await PDFDocument.create();
  const ref = quoteRef(request.number, q.version);
  doc.setTitle(`Quotation ${ref}`);
  doc.setAuthor(clean(seller.brandName));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28;
  const H = 841.89;
  const M = 40;
  const BOTTOM = 60;

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const text = (s: string, x: number, yy: number, o: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" } = {}) => {
    const size = o.size ?? 9;
    const f = o.f ?? font;
    const t = clean(s);
    page.drawText(t, { x: o.align === "right" ? x - f.widthOfTextAtSize(t, size) : x, y: yy, size, font: f, color: o.color ?? CHARCOAL });
  };
  const newPage = () => {
    page = doc.addPage([W, H]);
    y = H - M;
    text(`${seller.brandName} - Quotation ${ref} (continued)`, M, y, { size: 8, color: STONE });
    y -= 20;
  };
  const need = (h: number) => {
    if (y - h < BOTTOM) newPage();
  };
  const paragraph = (s: string, o: { size?: number; color?: ReturnType<typeof rgb>; width?: number; f?: PDFFont } = {}) => {
    const size = o.size ?? 9;
    for (const para of s.split(/\r?\n/)) {
      for (const l of wrap(para || " ", o.f ?? font, size, o.width ?? W - 2 * M)) {
        need(size + 4);
        text(l, M, y, { size, color: o.color, f: o.f });
        y -= size + 3;
      }
    }
  };

  // ── Header
  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: FOREST });
  text(seller.brandName || "Seller", M, y - 6, { size: 20, f: bold, color: FOREST });
  text("QUOTATION", W - M, y - 6, { size: 15, f: bold, align: "right", color: GOLD });
  y -= 26;
  const sellerLines = [
    [seller.addressLine, [seller.city, seller.state, seller.pincode].filter(Boolean).join(", ")].filter(Boolean).join(", ") || "Business address not set",
    [seller.phone && `Phone: ${seller.phone}`, seller.email && `Email: ${seller.email}`].filter(Boolean).join("   "),
    seller.gstin ? `GSTIN: ${seller.gstin}` : "",
  ].filter(Boolean);
  for (const s of sellerLines) for (const l of wrap(s, font, 9, 290)) {
    text(l, M, y);
    y -= 12;
  }

  let ry = H - M - 30;
  const meta: [string, string][] = [
    ["Quotation no.", ref],
    ["Date", dateOf(q.sentAt ?? q.updatedAt)],
    ["Valid until", formatYmd(q.validUntil)],
    ["Request no.", request.number],
  ];
  for (const [k, v] of meta) {
    text(k, W - M - 175, ry, { color: STONE });
    text(v, W - M, ry, { f: bold, align: "right" });
    ry -= 13;
  }
  y = Math.min(y, ry) - 8;

  if (q.status === "draft") {
    page.drawRectangle({ x: M, y: y - 24, width: W - 2 * M, height: 24, color: rgb(1, 0.96, 0.9), borderColor: GOLD, borderWidth: 1 });
    text("DRAFT - not yet sent to the customer. Prices may change.", M + 10, y - 16, { f: bold, color: RED });
    y -= 34;
  }

  // ── Customer
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: LINE });
  y -= 16;
  text("Quotation for", M, y, { f: bold, color: FOREST, size: 10 });
  text("Place of supply", W / 2 + 20, y, { f: bold, color: FOREST, size: 10 });
  y -= 14;
  const buyer = [
    request.companyName || request.customerName,
    request.companyName ? `Attn: ${request.customerName}` : "",
    request.siteLine1,
    request.siteLine2,
    request.siteLandmark ? `Near ${request.siteLandmark}` : "",
    `${request.siteCity}, ${request.siteState} ${request.sitePincode}`,
    `Phone: ${request.phone}   Email: ${request.email}`,
    request.gstin ? `GSTIN: ${request.gstin}` : "",
  ].filter(Boolean);
  let by = y;
  for (const l of buyer) for (const w of wrap(l, font, 9, W / 2 - M - 10)) {
    text(w, M, by);
    by -= 12;
  }
  text(`${request.siteState} (code ${stateCode(request.siteState)})`, W / 2 + 20, y);
  const taxLabel = q.taxType === "intra" ? "CGST + SGST (same state)" : q.taxType === "inter" ? "IGST (different state)" : "GST (business state not set)";
  text(`Tax: ${taxLabel}`, W / 2 + 20, y - 12, { color: STONE });
  text(`Project: ${PROJECT_TYPES[request.projectType]?.label ?? request.projectType}`, W / 2 + 20, y - 24, { color: STONE });
  y = by - 8;

  if (q.title) {
    y -= 4;
    paragraph(`Subject: ${q.title}`, { f: bold, size: 10 });
  }
  if (q.message) {
    y -= 2;
    paragraph(q.message, { color: CHARCOAL });
  }
  y -= 8;

  // ── Items
  const cols = [
    { h: "#", x: M, w: 14 },
    { h: "Description", x: M + 16, w: 178 },
    { h: "Qty", x: M + 196, w: 58, r: true },
    { h: "Rate", x: M + 258, w: 52, r: true },
    { h: "Disc.", x: M + 312, w: 28, r: true },
    { h: "Taxable", x: M + 344, w: 58, r: true },
    { h: "GST", x: M + 406, w: 50, r: true },
    { h: "Amount", x: W - M, w: 0, r: true },
  ];
  const header = () => {
    need(30);
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 18, color: SHADE });
    for (const c of cols) text(c.h, c.r ? c.x + c.w : c.x + 2, y, { f: bold, size: 8, align: c.r ? "right" : "left" });
    y -= 20;
  };
  header();
  q.items.forEach((it, i) => {
    const desc = wrap(it.description, bold, 8, cols[1].w - 4);
    const extra = [it.details, it.hsnSac ? `${it.kind === "service" ? "SAC" : "HSN"} ${it.hsnSac}` : ""].filter(Boolean).join(" | ");
    const sub = extra ? wrap(extra, font, 7.5, cols[1].w - 4) : [];
    const h = (desc.length + sub.length) * 10.5 + 8;
    if (y - h < BOTTOM + 20) {
      newPage();
      header();
    }
    text(String(i + 1), cols[0].x + 2, y, { size: 8 });
    desc.forEach((l, j) => text(l, cols[1].x + 2, y - j * 10.5, { size: 8, f: bold }));
    sub.forEach((l, j) => text(l, cols[1].x + 2, y - (desc.length + j) * 10.5, { size: 7.5, color: STONE }));
    const vals = [`${qty(it.quantity)} ${it.unit}`, num(it.ratePaise), it.discountPercent ? `${fmtNum(it.discountPercent)}%` : "-", num(it.taxablePaise), `${num(it.taxPaise)}`, num(it.totalPaise)];
    vals.forEach((v, j) => text(v, cols[j + 2].x + cols[j + 2].w, y, { size: 8, align: "right" }));
    text(`@${it.gstRate}%`, cols[6].x + cols[6].w, y - 10, { size: 7, align: "right", color: STONE });
    y -= h;
    page.drawLine({ start: { x: M, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.4, color: LINE });
  });

  // ── Totals
  need(120);
  y -= 6;
  const totals: [string, string, boolean?][] = [["Sub-total", rs(q.subtotalPaise)]];
  if (q.discountPaise) totals.push(["Discount", `- ${rs(q.discountPaise)}`]);
  totals.push(["Taxable value", rs(q.taxablePaise)]);
  if (q.taxType === "intra") totals.push(["CGST", rs(q.cgstPaise)], ["SGST", rs(q.sgstPaise)]);
  else if (q.taxType === "inter") totals.push(["IGST", rs(q.igstPaise)]);
  else totals.push(["GST", rs(q.taxPaise)]);
  totals.push(["Total (incl. GST)", rs(q.totalPaise), true]);
  for (const [k, v, strong] of totals) {
    text(k, W - M - 190, y, { f: strong ? bold : font, size: strong ? 11 : 9 });
    text(v, W - M, y, { f: strong ? bold : font, size: strong ? 11 : 9, align: "right", color: strong ? FOREST : CHARCOAL });
    y -= strong ? 18 : 13;
  }
  paragraph(`Amount in words: ${amountInWords(q.totalPaise)}`, { color: STONE });
  if (q.advancePercent > 0) {
    y -= 4;
    paragraph(`Advance payable before work starts: ${q.advancePercent}% (${rs(Math.round((q.totalPaise * q.advancePercent) / 100))}). Balance as per the terms below.`, { f: bold });
  }

  // ── Measurements provided by the customer
  const rows = parseMeasurements(request.measurements);
  if (rows.length) {
    y -= 10;
    need(40);
    text("Measurements provided", M, y, { f: bold, color: FOREST, size: 10 });
    y -= 14;
    for (const r of rows) {
      const a = rowAreaSqFt(r);
      paragraph(`${r.area}: ${sizeText(r)}${r.quantity > 1 ? ` x ${r.quantity}` : ""}${a != null ? ` (about ${fmtNum(a)} sq ft)` : ""}${r.note ? ` - ${r.note}` : ""}`, { size: 8.5 });
    }
    paragraph("Final quantities are confirmed by our measurement at the site.", { size: 8, color: STONE });
  }

  // ── Terms
  if (q.terms.trim()) {
    y -= 10;
    need(40);
    text("Terms and conditions", M, y, { f: bold, color: FOREST, size: 10 });
    y -= 14;
    paragraph(q.terms, { size: 8.5 });
  }

  // ── Acceptance
  y -= 12;
  need(50);
  page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.7, color: LINE });
  y -= 8;
  if (q.status === "approved") {
    const when = q.respondedAt ? dateOf(q.respondedAt) : "";
    paragraph(q.approvedVia === "customer" ? `Approved online by ${q.acceptedName} on ${when}.` : `Approval recorded by ${seller.brandName} on ${when}: ${q.acceptedName}.`, { f: bold, color: FOREST });
  } else if (q.status === "draft") {
    paragraph("Draft for internal review.", { color: STONE });
  } else {
    paragraph(`To accept this quotation, approve it online from your quotation page, or contact ${seller.brandName} quoting ${ref}. Prices are valid until ${formatYmd(q.validUntil, { long: true })}.`);
  }
  if (!seller.gstin) paragraph("The seller's GSTIN is not set in store settings.", { size: 8, color: RED });

  // Page numbers and footer on every page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const t = clean(`${seller.brandName} | Quotation ${ref} | Page ${i + 1} of ${pages.length} | Computer-generated quotation`);
    p.drawText(t, { x: (W - font.widthOfTextAtSize(t, 7.5)) / 2, y: 24, size: 7.5, font, color: STONE });
  });

  return doc.save();
}
