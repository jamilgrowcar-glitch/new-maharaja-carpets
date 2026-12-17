import "server-only";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import type { SalesQuotation, SalesQuotationItem } from "@/generated/prisma/client";
import { amountInWords } from "@/lib/order-math";
import { readQuotationFile } from "./files";
import { PDF_COLOURS, dmy, linesOf, qtyText, rateText } from "./labels";
import { totalsOf, type Company } from "./server";

/**
 * The quotation the customer receives: a real A4 PDF (text, not a picture) in the traditional layout of
 * the business: centred letterhead, "QUOTATION", To / Date, subject, bordered table, totals, amount in
 * words, terms and signature. Long tables continue on the next page with the headings repeated.
 *
 * The built-in fonts have no "₹", so amounts are written as "Rs.".
 */

export const A4 = { width: 595.28, height: 841.89 };
const M = 42;
const RIGHT = A4.width - M;
const FLOOR = 54;
const INK = rgb(0.13, 0.12, 0.12);
const SOFT = rgb(0.36, 0.34, 0.33);

export type PdfItem = Omit<SalesQuotationItem, "id" | "quotationId" | "catalogItemId">;
export type PdfQuotation = Pick<
  SalesQuotation,
  | "number" | "status" | "date" | "validUntil" | "subject" | "intro" | "reference" | "customerRef" | "customerName" | "contactPerson" | "phone" | "email" | "gstin" | "billAddress" | "billCity" | "billState" | "billPincode"
  | "shipSame" | "shipAddress" | "shipCity" | "shipState" | "shipPincode" | "gstTerms" | "deliveryTerms" | "paymentTerms" | "installationTerms" | "otherTerms" | "priceMode" | "taxType" | "discountPercent" | "discountFixedPaise"
  | "charges" | "showItemGst" | "showBank" | "roundOff" | "preparedBy"
> & { items: PdfItem[] };

/** Keeps every character the built-in fonts can draw, including – and “ ”. Others (Hindi, emoji) become "?". */
const clean = (s: string) =>
  s.replace(/₹\s?/g, "Rs. ").replace(/[\u2010\u2011\u2212]/g, "-").replace(/[\u00A0\u2009\u202F]/g, " ").replace(/[\u200B-\u200D\uFE0F\x00-\x1F]/g, "").replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC\u2122]/gu, "?");

const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Width of a text as it is really drawn. pdf-lib's own measure pulls letter pairs such as "AT" together,
 * but its drawing doesn't, so headings would sit off-centre and long lines could touch the border.
 */
const widths = new WeakMap<PDFFont, Map<string, number>>();
function widthOf(font: PDFFont, s: string, size: number) {
  let known = widths.get(font);
  if (!known) widths.set(font, (known = new Map()));
  let w = 0;
  for (const ch of s) {
    let c = known.get(ch);
    if (c == null) known.set(ch, (c = font.widthOfTextAtSize(ch, 1000)));
    w += c;
  }
  return (w * size) / 1000;
}

/** Breaks text to a width. A single word that is too long is cut, so nothing can run into the next column. */
function wrapText(s: string, font: PDFFont, size: number, width: number) {
  const out: string[] = [];
  for (const para of s.split("\n")) {
    let cur = "";
    for (let w of clean(para.replace(/\t/g, " ")).split(/ +/).filter(Boolean)) {
      if (cur && widthOf(font, `${cur} ${w}`, size) <= width) {
        cur += ` ${w}`;
        continue;
      }
      if (cur) out.push(cur);
      while (widthOf(font, w, size) > width) {
        let n = w.length - 1;
        while (n > 1 && widthOf(font, w.slice(0, n), size) > width) n--;
        out.push(w.slice(0, n));
        w = w.slice(n);
      }
      cur = w;
    }
    out.push(cur);
  }
  while (out.length > 1 && !out.at(-1)) out.pop();
  return out;
}

const placeLines = (address: string, city: string, state: string, pin: string) => [...linesOf(address), [city, state].filter(Boolean).join(", ") + (pin ? ` - ${pin}` : "")].filter(Boolean);

/** Comfortable spacing; a little tighter when that saves a whole page. */
export async function buildSalesQuotationPdf(q: PdfQuotation, co: Company) {
  const normal = await draw(q, co, false);
  if (normal.getPageCount() === 1) return normal.save();
  const tight = await draw(q, co, true);
  return (tight.getPageCount() < normal.getPageCount() ? tight : normal).save();
}

async function draw(q: PdfQuotation, co: Company, tight: boolean) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Quotation ${q.number}`);
  doc.setAuthor(clean(co.companyName));
  doc.setSubject(clean(q.subject));
  doc.setLanguage("en-IN");
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const hex = (PDF_COLOURS[co.colour] ?? PDF_COLOURS.maroon).hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const BRAND = rgb(r, g, b);
  const GOLD = rgb(0.7, 0.54, 0.29);
  const image = async (name: string): Promise<PDFImage | null> => {
    const file = name ? await readQuotationFile(name) : null;
    return file ? doc.embedPng(new Uint8Array(file)) : null;
  };
  const logo = co.logo && co.logo !== "mark" ? await image(co.logo) : null;
  const signature = await image(co.signatureFile);
  const totals = totalsOf(q);
  const draft = q.status === "draft";

  let page!: PDFPage;
  let y = 0;

  type TextOptions = { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" | "center"; max?: number };
  const text = (s: string, x: number, yy: number, o: TextOptions = {}) => {
    const f = o.font ?? serif;
    let size = o.size ?? 10.5;
    const t = clean(s);
    // Very large amounts get a smaller size rather than crossing the border.
    if (o.max) while (size > 5 && widthOf(f, t, size) > o.max) size -= 0.25;
    const w = widthOf(f, t, size);
    page.drawText(t, { x: o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x, y: yy, size, font: f, color: o.color ?? INK });
    return w;
  };
  const rule = (x1: number, y1: number, x2: number, y2: number, thickness = 0.7, color = BRAND) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color });

  const addPage = (first = false) => {
    page = doc.addPage([A4.width, A4.height]);
    y = A4.height - 40;
    if (draft) page.drawText("DRAFT", { x: 150, y: 300, size: 120, font: bold, color: rgb(0.93, 0.91, 0.9), rotate: degrees(45) });
    if (first) return;
    text(co.companyName, M, y, { font: bold, size: 11, color: BRAND, max: 300 });
    text(`Quotation No. ${q.number} (continued)`, RIGHT, y, { size: 9.5, color: SOFT, align: "right" });
    rule(M, y - 8, RIGHT, y - 8);
    y -= 26;
  };
  const need = (h: number) => {
    if (y - h < FLOOR) addPage();
  };
  const paragraph = (s: string, o: TextOptions & { x?: number; width?: number; gap?: number } = {}) => {
    const size = o.size ?? 10.5;
    const x = o.x ?? M;
    for (const l of wrapText(s, o.font ?? serif, size, o.width ?? RIGHT - x)) {
      need(size + 3);
      text(l, x, y, { ...o, size });
      y -= size + (o.gap ?? 3);
    }
  };

  /* ---- Letterhead ---- */
  addPage(true);
  const LOGO = 46;
  if (logo) {
    const k = Math.min(LOGO / logo.height, 78 / logo.width);
    page.drawImage(logo, { x: M, y: y + 12 - logo.height * k, width: logo.width * k, height: logo.height * k });
  } else if (co.logo === "mark") {
    // The website's N: two uprights and a gold strip
    const o = { x: M, y: y + 10, scale: 1.15 };
    page.drawSvgPath("M0 0h5.5v34H0z", { ...o, color: BRAND });
    page.drawSvgPath("M29.5 0H35v34h-5.5z", { ...o, color: BRAND });
    page.drawSvgPath("M0 0h8.5L35 34h-8.5z", { ...o, color: GOLD });
  }
  const side = co.logo ? 88 : 0;
  const head = { align: "center", max: RIGHT - M - side * 2 } as const;
  const mid = A4.width / 2;
  text(co.companyName.toUpperCase(), mid, y - 8, { ...head, font: bold, size: 23, color: BRAND });
  y -= 25;
  for (const l of linesOf(co.address).flatMap((a) => wrapText(a, serif, 10.5, head.max))) {
    text(l, mid, y, { ...head, size: 10.5 });
    y -= 13;
  }
  const contact = [co.phone && `Contact: ${co.phone}`, co.email && `Email: ${co.email}`].filter(Boolean).join("   |   ");
  if (contact) {
    text(contact, mid, y, { ...head, size: 10.5 });
    y -= 13;
  }
  if (co.gstin) {
    text(`GSTIN: ${co.gstin}`, mid, y, { ...head, font: bold, size: 10 });
    y -= 13;
  }
  y = Math.min(y, A4.height - 40 - LOGO) + 2;
  rule(M, y, RIGHT, y, 1.6);
  rule(M, y - 3, RIGHT, y - 3, 0.5);
  y -= tight ? 21 : 24;
  const tw = text("QUOTATION", mid, y, { align: "center", font: bold, size: 15, color: BRAND });
  rule(mid - tw / 2, y - 3, mid + tw / 2, y - 3, 0.9);
  y -= tight ? 20 : 24;

  /* ---- Customer on the left, date and numbers on the right ---- */
  const META = RIGHT - 190;
  let ry = y;
  const meta: [string, string][] = [["Date", dmy(q.date)], ["Quotation No.", q.number], ["Valid until", dmy(q.validUntil)]];
  if (q.reference) meta.push(["Our ref.", q.reference]);
  if (q.customerRef) meta.push(["Your ref.", q.customerRef]);
  for (const [k, v] of meta) {
    text(`${k}:`, META, ry, { font: bold, size: 10 });
    for (const l of wrapText(v, serif, 10, RIGHT - META - 72)) {
      text(l, META + 72, ry, { size: 10 });
      ry -= 14;
    }
  }
  text("To,", M, y, { font: bold });
  y -= 14;
  const LEFT = META - M - 16;
  const left = (s: string, o: TextOptions = {}) => {
    for (const l of wrapText(s, o.font ?? serif, 10.5, LEFT)) {
      need(14);
      text(l, M, y, o);
      y -= tight ? 12.5 : 13.5;
    }
  };
  left(q.customerName, { font: bold });
  if (q.contactPerson) left(`Attn: ${q.contactPerson}`);
  placeLines(q.billAddress, q.billCity, q.billState, q.billPincode).forEach((l) => left(l));
  if (q.phone) left(`Phone: ${q.phone}`);
  if (q.email) left(`Email: ${q.email}`);
  if (q.gstin) left(`GSTIN: ${q.gstin}`);
  if (!q.shipSame) {
    y -= 4;
    left("Delivery / site address:", { font: bold });
    placeLines(q.shipAddress, q.shipCity, q.shipState, q.shipPincode).forEach((l) => left(l));
  }
  if (doc.getPageCount() === 1) y = Math.min(y, ry);
  y -= 8;

  /* ---- Subject and opening words ---- */
  if (q.subject) {
    const label = "Subject: ";
    const w = widthOf(bold, label, 11);
    need(28);
    text(label, M, y, { font: bold, size: 11, color: BRAND });
    paragraph(q.subject, { x: M + w, font: bold, size: 11 });
    y -= 6;
  }
  need(60);
  paragraph("Dear Sir/Madam,");
  if (q.intro.trim()) {
    y -= 3;
    paragraph(q.intro);
  }
  y -= 8;

  /* ---- Table ---- */
  const X = [M, M + 34, RIGHT - 228, RIGHT - 160, RIGHT - 88, RIGHT];
  const PAD = 5;
  const HEAD = ["Sl. No.", "Description of Material", "Quantity", "Rate (Rs.)", "Amount (Rs.)"];
  const borders = (top: number, bottom: number, cols = X) => {
    for (const x of cols) rule(x, top, x, bottom);
  };
  const tableHead = () => {
    page.drawRectangle({ x: M, y: y - 20, width: RIGHT - M, height: 20, color: BRAND });
    HEAD.forEach((h, i) => text(h, (X[i] + X[i + 1]) / 2, y - 14, { align: "center", font: bold, size: 10, color: rgb(1, 1, 1), max: X[i + 1] - X[i] - 4 }));
    y -= 20;
  };
  need(80);
  tableHead();

  const DESC = X[2] - X[1] - PAD * 2;
  const LH = tight ? 11.5 : 12.5;
  const GAP = tight ? 6 : 9;
  const inter = q.taxType === "inter";
  q.items.forEach((it, i) => {
    const a = totals.lines[i];
    const gst = it.gstRate ?? 0;
    const rows: { s: string; font: PDFFont; size: number; color?: ReturnType<typeof rgb> }[] = [];
    const push = (s: string, font: PDFFont, size: number, color?: ReturnType<typeof rgb>) => wrapText(s, font, size, DESC).forEach((l) => rows.push({ s: l, font, size, color }));
    push(it.name, bold, 10.5);
    if (it.description) push(it.description, serif, 9.5, SOFT);
    if (it.hsnSac) push(`${it.kind === "service" ? "SAC" : "HSN"}: ${it.hsnSac}`, serif, 9, SOFT);
    if (a.ownDiscount) push(`Less discount ${rateText(it.discountPercent)}: Rs. ${money(a.ownDiscount)}`, italic, 9.5);
    if (q.showItemGst) {
      if (it.gstRate == null) push("GST: not chosen yet", italic, 9.5);
      else {
        const parts = gst === 0 ? "" : inter ? ` (IGST)` : ` (CGST ${rateText(gst / 2)} + SGST ${rateText(gst / 2)})`;
        push(`${q.priceMode === "inclusive" ? "Includes GST" : "GST"} @ ${rateText(gst)}${parts}: Rs. ${money(a.tax)}`, italic, 9.5, BRAND);
      }
    }
    const unit = wrapText(it.unit, serif, 9, X[3] - X[2] - 6);
    const height = Math.max(rows.length, 1 + unit.length) * LH + GAP;
    // Keep a row in one piece unless it is too tall for a page.
    if (y - height < FLOOR && height < 420) {
      rule(M, y, RIGHT, y);
      addPage();
      tableHead();
    }
    let top = y;
    const first = () => {
      const yy = y - LH;
      text(String(i + 1), (X[0] + X[1]) / 2, yy, { align: "center" });
      text(qtyText(it.quantity), (X[2] + X[3]) / 2, yy, { align: "center", max: X[3] - X[2] - 6 });
      unit.forEach((u, n) => text(u, (X[2] + X[3]) / 2, yy - (n + 1) * 11, { align: "center", size: 9, color: SOFT }));
      text(it.ratePaise == null ? "-" : money(it.ratePaise), X[4] - PAD, yy, { align: "right", max: X[4] - X[3] - PAD * 2 });
      text(it.ratePaise == null ? "-" : money(a.amount), X[5] - PAD, yy, { align: "right", max: X[5] - X[4] - PAD * 2 });
    };
    first();
    const start = y;
    for (const row of rows) {
      if (y - LH - 8 < FLOOR) {
        borders(top, y - 6);
        rule(M, y - 6, RIGHT, y - 6);
        addPage();
        tableHead();
        top = y;
      }
      y -= LH;
      text(row.s, X[1] + PAD, y, row);
    }
    y = top === start ? start - height : y - GAP + 1;
    borders(top, y);
    rule(M, y, RIGHT, y, 0.5);
  });

  /* ---- Totals, in the same box ---- */
  const rowsOut: { label: string; value: string; strong?: boolean }[] = [];
  const incl = q.priceMode === "inclusive";
  const plain = totals.discount === 0 && totals.charges.length === 0;
  rowsOut.push({ label: incl ? "Subtotal (including GST)" : "Subtotal", value: money(totals.subtotal) });
  if (totals.discount) {
    const only = totals.discount === totals.overallDiscount && q.discountPercent > 0 ? ` (${rateText(q.discountPercent)})` : "";
    rowsOut.push({ label: `Less: Discount${only}`, value: `- ${money(totals.discount)}` });
  }
  totals.chargeRows.forEach((c) => rowsOut.push({ label: `Add: ${c.label}${c.gstRate == null ? "" : incl ? ` (incl. ${rateText(c.gstRate)} GST)` : ` (GST ${rateText(c.gstRate)})`}`, value: money(c.amountPaise) }));
  if (!incl) {
    if (!plain) rowsOut.push({ label: "Taxable value", value: money(totals.taxable) });
    for (const x of totals.byRate) {
      if (x.rate === 0) continue;
      const on = totals.byRate.length > 1 ? ` on Rs. ${money(x.taxable)}` : "";
      if (inter) rowsOut.push({ label: `Add: IGST @ ${rateText(x.rate)}${on}`, value: money(x.igst) });
      else rowsOut.push({ label: `Add: CGST @ ${rateText(x.rate / 2)}${on}`, value: money(x.cgst) }, { label: `Add: SGST @ ${rateText(x.rate / 2)}${on}`, value: money(x.sgst) });
    }
    if (!totals.tax) rowsOut.push({ label: "GST", value: "Nil" });
  }
  if (totals.roundOff) rowsOut.push({ label: "Round off", value: `${totals.roundOff < 0 ? "- " : "+ "}${money(Math.abs(totals.roundOff))}` });
  rowsOut.push({ label: incl ? "GRAND TOTAL (including GST)" : "GRAND TOTAL", value: money(totals.total), strong: true });

  const words = wrapText(`Amount in words: ${amountInWords(totals.total)}`, bold, 10.5, RIGHT - M - PAD * 2);
  const inside = incl && totals.tax ? wrapText(`GST included in the total: ${totals.byRate.filter((x) => x.rate).map((x) => (inter ? `IGST ${rateText(x.rate)} Rs. ${money(x.igst)}` : `CGST ${rateText(x.rate / 2)} Rs. ${money(x.cgst)} + SGST ${rateText(x.rate / 2)} Rs. ${money(x.sgst)}`) + ` on Rs. ${money(x.taxable)}`).join("; ")}. Taxable value Rs. ${money(totals.taxable)}.`, serif, 9.5, RIGHT - M - PAD * 2) : [];
  const ROW = tight ? 14.5 : 17;
  const boxHeight = rowsOut.length * ROW + 5 + (words.length + inside.length) * 14 + 8;
  const split = [M, X[4], RIGHT];
  if (y - boxHeight < FLOOR && boxHeight < 600) {
    addPage();
    rule(M, y, RIGHT, y);
  }
  for (const row of rowsOut) {
    const h = row.strong ? ROW + 5 : ROW;
    const base = row.strong ? h / 2 - 4 : h / 2 - 3.4;
    if (y - h < FLOOR) {
      addPage();
      rule(M, y, RIGHT, y);
    }
    if (row.strong) page.drawRectangle({ x: M, y: y - h, width: RIGHT - M, height: h, color: rgb(0.965, 0.94, 0.9) });
    const o = { font: row.strong ? bold : serif, size: row.strong ? 12 : 10.5, color: row.strong ? BRAND : INK, align: "right" } as const;
    text(row.label, X[4] - PAD, y - h + base, { ...o, max: X[4] - M - PAD * 2 });
    text(row.value, RIGHT - PAD, y - h + base, { ...o, max: RIGHT - X[4] - PAD * 2 });
    borders(y, y - h, split);
    y -= h;
    rule(M, y, RIGHT, y, 0.5);
  }
  const wordsHeight = (words.length + inside.length) * 14 + 8;
  need(wordsHeight);
  const boxTop = y;
  words.forEach((l) => text(l, M + PAD, (y -= 14), { font: bold, size: 10.5 }));
  inside.forEach((l) => text(l, M + PAD, (y -= 14), { size: 9.5, color: SOFT }));
  y = boxTop - wordsHeight;
  borders(boxTop, y, [M, RIGHT]);
  rule(M, boxTop, RIGHT, boxTop, 0.5);
  rule(M, y, RIGHT, y);
  y -= tight ? 18 : 22;

  /* ---- Terms ---- */
  const terms = [
    ["GST", q.gstTerms], ["Delivery", q.deliveryTerms], ["Payment", q.paymentTerms], ["Installation", q.installationTerms], ["Validity", `This quotation is valid until ${dmy(q.validUntil)}.`],
    ...linesOf(q.otherTerms).map((l) => ["", l]),
  ].filter(([, v]) => v.trim());
  const bank = [["Account name", co.bank.accountName], ["Bank", [co.bank.name, co.bank.branch].filter(Boolean).join(", ")], ["Account no.", co.bank.accountNumber], ["IFSC", co.bank.ifsc], ["UPI", co.bank.upi]].filter(([, v]) => v);
  const withBank = q.showBank && bank.length > 0;
  const SIGN = tight ? 88 : 116;
  const TERM = tight ? 12.2 : 13;
  const NEXT = tight ? 0.8 : 2;
  // The terms and the signature go to the next page together, so a signature never stands there alone.
  const closing = 16 + terms.reduce((h, [label, body]) => h + wrapText(body, serif, 10, RIGHT - M - 22 - (label ? widthOf(bold, `${label}: `, 10) : 0)).length * TERM + NEXT, 0) + (withBank ? 23 + bank.length * 13 : 0) + 12 + SIGN;
  need(closing < 560 ? closing : 48);
  text("Terms & Conditions:", M, y, { font: bold, size: 11.5, color: BRAND });
  y -= 16;
  terms.forEach(([label, body], i) => {
    need(14);
    text(`${i + 1}.`, M + 4, y, { size: 10 });
    const lw = label ? widthOf(bold, `${label}: `, 10) : 0;
    if (label) text(`${label}:`, M + 22, y, { font: bold, size: 10 });
    // The label sits on the first line only; a long text then uses the full width.
    const [head1, ...rest] = wrapText(body, serif, 10, RIGHT - M - 22 - lw);
    text(head1, M + 22 + lw, y, { size: 10 });
    y -= TERM;
    if (rest.length) paragraph(rest.join("\n"), { x: M + 22 + lw, size: 10, gap: TERM - 10 });
    y -= NEXT;
  });

  /* ---- Bank details ---- */
  if (withBank) {
    y -= 8;
    need(16 + bank.length * 13);
    text("Bank Details:", M, y, { font: bold, size: 11.5, color: BRAND });
    y -= 15;
    for (const [k, v] of bank) {
      text(`${k}:`, M + 4, y, { font: bold, size: 10 });
      text(v, M + 84, y, { size: 10, max: RIGHT - M - 84 });
      y -= 13;
    }
  }

  /* ---- Signature: always in one piece ---- */
  y -= 12;
  need(SIGN);
  text("Thanking you.", M, y);
  const cx = RIGHT - 105;
  text("Yours faithfully,", cx, y, { align: "center" });
  text(`For ${co.companyName}`, cx, y - 16, { align: "center", font: bold, size: 11, color: BRAND, max: 210 });
  if (signature) {
    const k = Math.min((tight ? 38 : 48) / signature.height, 150 / signature.width, 1);
    page.drawImage(signature, { x: cx - (signature.width * k) / 2, y: y - (tight ? 59 : 72), width: signature.width * k, height: signature.height * k });
  }
  const under = tight ? 62 : 78;
  rule(cx - 80, y - under, cx + 80, y - under, 0.6, SOFT);
  if (co.signatoryName) text(co.signatoryName, cx, y - under - 12, { align: "center", size: 10, font: bold, max: 200 });
  text("Authorised Signatory", cx, y - under - (co.signatoryName ? 24 : 12), { align: "center", size: 9.5, color: SOFT });

  /* ---- Footer on every page ---- */
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    page = p;
    rule(M, 36, RIGHT, 36, 0.5, GOLD);
    text(`Quotation No. ${q.number}${draft ? " (draft, not yet issued)" : ""}`, M, 24, { size: 8.5, color: SOFT, max: 380 });
    text(`Page ${i + 1} of ${pages.length}`, RIGHT, 24, { size: 8.5, color: SOFT, align: "right" });
  });
  return doc;
}
