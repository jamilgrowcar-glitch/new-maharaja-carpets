import "server-only";
import { captureEnquiry } from "@/lib/ai/leads";
import { randomBytes } from "node:crypto";
import { sameToken } from "@/lib/signatures";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { mailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { CheckoutError, nextSequence, startPayment } from "@/lib/orders";
import { taxTypeFor } from "@/lib/order-math";
import { paymentMode } from "@/lib/payments";
import { formatINR } from "@/lib/money";
import { addDays, formatYmd, istParts, isYmd } from "@/lib/booking-dates";
import { quoteTotals } from "@/lib/quote-math";
import { PROJECT_TYPES, quoteRef } from "@/lib/quote-labels";
import { writeQuoteFile, type PreparedFile } from "@/lib/quote-files";
import type { Answer } from "@/lib/booking-questions";
import type { MeasurementRow } from "@/lib/quote-math";
import type { AddressInput } from "@/lib/address";

/**
 * Quotations.
 *
 * Request (customer) → quotation drafted and sent by staff (version 1, 2, …) → the customer approves,
 * asks for changes or declines → staff turn the approved quotation into an order (for payment and the
 * GST invoice) and/or service jobs (to schedule the work).
 *
 * Only the latest sent version can be approved, and only until its "valid until" date.
 */

export class QuoteError extends Error {}

export const quoteLink = (r: { number: string; accessToken: string }) => `/quote/${r.number}?t=${r.accessToken}`;

export function canViewQuote(r: { userId: number | null; accessToken: string }, who: { customerId?: number | null; token?: string | null; staff?: boolean }) {
  if (who.staff) return true;
  if (who.customerId && r.userId === who.customerId) return true;
  return sameToken(r.accessToken, who.token);
}

export const today = () => istParts(new Date()).ymd;
export const isExpired = (q: { status: string; validUntil: string }, on = today()) => q.status === "sent" && q.validUntil < on;

async function event(requestId: number, status: string, note: string, opts: { byUserId?: number | null; internal?: boolean } = {}) {
  await db.quoteEvent.create({ data: { requestId, status, note, byUserId: opts.byUserId ?? null, internal: opts.internal ?? false } });
}

/** Emails the customer. Records an event only when the email really went out. */
async function tellCustomer(r: { id: number; status: string; email: string; customerName: string; number: string; accessToken: string }, subject: string, body: string) {
  const { brandName } = await getSiteSettings();
  const res = await sendMail(r.email, `${brandName}: ${subject}`, `Hello ${r.customerName},\n\n${body}\n\nSee your quotation request:\n${siteUrl(quoteLink(r))}\n`);
  if (res.sent) await event(r.id, r.status, `Email sent to ${r.email}: ${subject}.`);
}

async function tellStore(subject: string, body: string) {
  const s = await getSiteSettings();
  if (s.email && mailConfigured()) await sendMail(s.email, subject, body);
}

// ── Requests ────────────────────────────────────────────────

export type NewQuoteRequest = {
  projectType: string;
  userId: number | null;
  contact: { name: string; email: string; phone: string; companyName: string; gstin: string };
  site: AddressInput;
  answers: Answer[];
  measurements: MeasurementRow[];
  siteVisit: boolean;
  preferredDate: string;
  timeline: string;
  budget: string;
  note: string;
  source: { label: string; url: string };
  files: PreparedFile[];
};

export async function createQuoteRequest(input: NewQuoteRequest) {
  if (!PROJECT_TYPES[input.projectType]) throw new QuoteError("Choose what the quotation is for.");
  const r = await db.$transaction(async (tx) => {
    const seq = await nextSequence(tx, "quote");
    return tx.quoteRequest.create({
      data: {
        number: `QT-${100000 + seq}`,
        accessToken: randomBytes(24).toString("base64url"),
        userId: input.userId,
        projectType: input.projectType,
        sourceLabel: input.source.label.slice(0, 200),
        sourceUrl: input.source.url.slice(0, 300),
        customerName: input.contact.name,
        email: input.contact.email,
        phone: input.contact.phone,
        companyName: input.contact.companyName,
        gstin: input.contact.gstin,
        siteLine1: input.site.line1,
        siteLine2: input.site.line2 ?? "",
        siteLandmark: input.site.landmark ?? "",
        siteCity: input.site.city,
        siteState: input.site.state,
        sitePincode: input.site.pincode,
        details: JSON.stringify(input.answers),
        measurements: JSON.stringify(input.measurements),
        siteVisit: input.siteVisit,
        preferredDate: input.preferredDate,
        timeline: input.timeline,
        budget: input.budget,
        customerNote: input.note,
        history: { create: { status: "new", note: "Quotation request received." } },
      },
    });
  });

  // Files are written after the request exists; a failed write does not lose the request.
  for (const f of input.files) {
    try {
      const fileName = await writeQuoteFile(r.id, f);
      await db.quoteFile.create({ data: { requestId: r.id, kind: f.kind, originalName: f.originalName, fileName, mime: f.mime, sizeBytes: f.data.length, width: f.width, height: f.height } });
    } catch (e) {
      console.error(`Quote ${r.number}: a file could not be saved`, e);
    }
  }

  // AI copy: every website enquiry also lands in the CRM as a lead (never stops the request if it fails).
  await captureEnquiry({ name: r.customerName, phone: r.phone, email: r.email, source: "website_quote", interest: PROJECT_TYPES[r.projectType].label, city: r.siteCity, budget: r.budget, quoteRequestId: r.id, userId: r.userId });
  await tellCustomer(r, `quotation request ${r.number} received`, `Thank you for your request for ${PROJECT_TYPES[r.projectType].label.toLowerCase()}. We will review it${r.siteVisit ? " and call you to arrange a site visit" : ""}, then send you a quotation.`);
  await tellStore(`New quotation request ${r.number}: ${PROJECT_TYPES[r.projectType].label}`, `${r.customerName}${r.companyName ? ` (${r.companyName})` : ""}, ${r.phone}\n${r.siteCity}\n\n${siteUrl(`/admin/quotes/${r.id}`)}`);
  return r;
}

export async function addFiles(requestId: number, files: PreparedFile[], by: "customer" | "staff", byUserId?: number) {
  for (const f of files) {
    const fileName = await writeQuoteFile(requestId, f);
    await db.quoteFile.create({ data: { requestId, kind: f.kind, originalName: f.originalName, fileName, mime: f.mime, sizeBytes: f.data.length, width: f.width, height: f.height, uploadedBy: by } });
  }
  const r = await db.quoteRequest.findUniqueOrThrow({ where: { id: requestId } });
  await event(requestId, r.status, `${by === "customer" ? "Customer" : "Our team"} added ${files.length} ${files.length === 1 ? "file" : "files"}.`, { byUserId });
}

/** Staff: start working on a request, close it, or reopen it. */
export async function setRequestStatus(requestId: number, to: "reviewing" | "closed" | "reopen", by: { staffId: number; reason?: string }) {
  const r = await db.quoteRequest.findUniqueOrThrow({ where: { id: requestId } });
  if (to === "reviewing") {
    if (r.status !== "new") throw new QuoteError("Only new requests can be moved to “being prepared”.");
    await db.quoteRequest.update({ where: { id: requestId }, data: { status: "reviewing" } });
    await event(requestId, "reviewing", "We are preparing your quotation.", { byUserId: by.staffId });
  } else if (to === "closed") {
    if (r.status === "converted" || r.status === "closed") throw new QuoteError("This request is already finished.");
    const reason = (by.reason ?? "").trim();
    if (reason.length < 3) throw new QuoteError("Please give a reason (the customer sees it).");
    await db.quoteRequest.update({ where: { id: requestId }, data: { status: "closed", closeReason: reason } });
    await db.quotation.updateMany({ where: { requestId, status: "sent" }, data: { status: "superseded" } });
    await event(requestId, "closed", `Request closed: ${reason}`, { byUserId: by.staffId });
  } else {
    if (r.status !== "closed" && r.status !== "declined") throw new QuoteError("Only closed or declined requests can be reopened.");
    await db.quoteRequest.update({ where: { id: requestId }, data: { status: "reviewing", closeReason: "" } });
    await event(requestId, "reviewing", "Request reopened.", { byUserId: by.staffId });
  }
}

/** Customer withdraws their request (before approving). */
export async function withdrawRequest(requestId: number, reason: string) {
  const r = await db.quoteRequest.findUniqueOrThrow({ where: { id: requestId } });
  if (!["new", "reviewing", "quoted", "changes_requested"].includes(r.status)) throw new QuoteError("This request can no longer be withdrawn online. Please contact us.");
  await db.quoteRequest.update({ where: { id: requestId }, data: { status: "closed", closeReason: reason ? `Withdrawn by the customer: ${reason}` : "Withdrawn by the customer" } });
  await db.quotation.updateMany({ where: { requestId, status: "sent" }, data: { status: "superseded" } });
  await event(requestId, "closed", `Withdrawn by the customer${reason ? `: ${reason}` : ""}.`);
  await tellStore(`Quotation request ${r.number} withdrawn`, `${r.customerName} withdrew request ${r.number}.${reason ? `\nReason: ${reason}` : ""}\n\n${siteUrl(`/admin/quotes/${r.id}`)}`);
}

// ── Quotations ──────────────────────────────────────────────

export type QuotationItemInput = {
  kind: "goods" | "service";
  description: string;
  details: string;
  hsnSac: string;
  unit: string;
  quantity: number;
  ratePaise: number;
  discountPercent: number;
  gstRate: number;
};

export type QuotationInput = {
  title: string;
  validUntil: string;
  advancePercent: number;
  terms: string;
  message: string;
  items: QuotationItemInput[];
};

/** Creates a new draft (copying nothing) or updates an existing draft. Sent quotations are never edited. */
export async function saveDraft(requestId: number, input: QuotationInput, by: { staffId: number; quotationId?: number | null }) {
  const r = await db.quoteRequest.findUniqueOrThrow({ where: { id: requestId } });
  if (["converted", "closed", "approved"].includes(r.status)) throw new QuoteError("This request is finished; reopen it before preparing a new quotation.");
  if (!isYmd(input.validUntil) || input.validUntil < today()) throw new QuoteError("“Valid until” must be today or later.");
  if (input.items.length === 0) throw new QuoteError("Add at least one item.");
  const settings = await getSiteSettings();
  const taxType = taxTypeFor(settings.state, r.siteState);
  const totals = quoteTotals(input.items, taxType);
  if (totals.total <= 0) throw new QuoteError("The quotation total must be more than zero.");

  const data = {
    title: input.title,
    validUntil: input.validUntil,
    advancePercent: input.advancePercent,
    terms: input.terms,
    message: input.message,
    taxType,
    sellerState: settings.state,
    subtotalPaise: totals.subtotal,
    discountPaise: totals.discount,
    taxablePaise: totals.taxable,
    taxPaise: totals.tax,
    cgstPaise: totals.cgst,
    sgstPaise: totals.sgst,
    igstPaise: totals.igst,
    totalPaise: totals.total,
  };
  const items = input.items.map((it, i) => ({
    ...it,
    basePaise: totals.lines[i].base,
    discountPaise: totals.lines[i].discount,
    taxablePaise: totals.lines[i].taxable,
    taxPaise: totals.lines[i].tax,
    totalPaise: totals.lines[i].total,
    sortOrder: i,
  }));

  return db.$transaction(async (tx) => {
    if (by.quotationId) {
      const q = await tx.quotation.findFirst({ where: { id: by.quotationId, requestId } });
      if (!q) throw new QuoteError("Quotation not found.");
      if (q.status !== "draft") throw new QuoteError("This version has been sent and can't be changed. Start a new version instead.");
      await tx.quotationItem.deleteMany({ where: { quotationId: q.id } });
      return tx.quotation.update({ where: { id: q.id }, data: { ...data, items: { create: items } } });
    }
    const existingDraft = await tx.quotation.findFirst({ where: { requestId, status: "draft" } });
    if (existingDraft) throw new QuoteError(`Version ${existingDraft.version} is still a draft. Edit or send it first.`);
    const last = await tx.quotation.aggregate({ where: { requestId }, _max: { version: true } });
    const created = await tx.quotation.create({ data: { ...data, requestId, version: (last._max.version ?? 0) + 1, createdById: by.staffId, items: { create: items } } });
    if (r.status === "new") await tx.quoteRequest.update({ where: { id: requestId }, data: { status: "reviewing" } });
    return created;
  });
}

export async function deleteDraft(quotationId: number) {
  const q = await db.quotation.findUniqueOrThrow({ where: { id: quotationId } });
  if (q.status !== "draft") throw new QuoteError("Only drafts can be deleted.");
  await db.quotation.delete({ where: { id: q.id } });
}

/** Sends a draft to the customer. Earlier versions waiting for an answer are replaced by it. */
export async function sendQuotation(quotationId: number, by: { staffId: number }) {
  const q = await db.quotation.findUniqueOrThrow({ where: { id: quotationId }, include: { request: true, items: true } });
  if (q.status !== "draft") throw new QuoteError("This version has already been sent.");
  if (q.items.length === 0) throw new QuoteError("Add at least one item before sending.");
  if (q.validUntil < today()) throw new QuoteError("“Valid until” is in the past. Change it before sending.");
  if (["converted", "closed", "approved"].includes(q.request.status)) throw new QuoteError("This request is finished.");
  const r = await db.$transaction(async (tx) => {
    await tx.quotation.updateMany({ where: { requestId: q.requestId, status: { in: ["sent", "changes_requested"] }, id: { not: q.id } }, data: { status: "superseded" } });
    await tx.quotation.update({ where: { id: q.id }, data: { status: "sent", sentAt: new Date() } });
    const r = await tx.quoteRequest.update({ where: { id: q.requestId }, data: { status: "quoted" } });
    await tx.quoteEvent.create({
      data: { requestId: q.requestId, status: "quoted", byUserId: by.staffId, note: `Quotation ${quoteRef(r.number, q.version)} sent: ${formatINR(q.totalPaise)} including GST, valid until ${formatYmd(q.validUntil)}.` },
    });
    return r;
  });
  await tellCustomer(
    r,
    `your quotation ${quoteRef(r.number, q.version)}`,
    `Your quotation is ready: ${formatINR(q.totalPaise)} including GST, valid until ${formatYmd(q.validUntil, { long: true })}.\n\nYou can view and download it, approve it, or ask for changes on the page below.`,
  );
}

/** The quotation the customer can act on: the latest sent version, if not expired. */
export function actionable<T extends { status: string; validUntil: string; version: number }>(quotations: T[]) {
  const sent = quotations.filter((q) => q.status === "sent").sort((a, b) => b.version - a.version)[0];
  return sent && !isExpired(sent) ? sent : null;
}

export async function customerRespond(quotationId: number, action: "approve" | "changes" | "decline", input: { name: string; message: string; ip: string }) {
  const q = await db.quotation.findUniqueOrThrow({ where: { id: quotationId }, include: { request: true } });
  if (q.status !== "sent") throw new QuoteError("This version of the quotation is no longer open. Please refresh the page.");
  if (isExpired(q)) throw new QuoteError(`This quotation expired on ${formatYmd(q.validUntil)}. Ask us for an updated quotation.`);
  if (q.request.status !== "quoted") throw new QuoteError("This quotation request is no longer open.");
  const r = q.request;
  const ref = quoteRef(r.number, q.version);

  if (action === "approve") {
    await db.$transaction(async (tx) => {
      const ok = await tx.quotation.updateMany({ where: { id: q.id, status: "sent" }, data: { status: "approved", respondedAt: new Date(), acceptedName: input.name, acceptedIp: input.ip, approvedVia: "customer", response: input.message } });
      if (ok.count !== 1) throw new QuoteError("This quotation was just changed. Please refresh the page.");
      await tx.quoteRequest.update({ where: { id: r.id }, data: { status: "approved" } });
      await tx.quoteEvent.create({ data: { requestId: r.id, status: "approved", note: `Quotation ${ref} approved online by ${input.name}.${input.message ? ` Note: ${input.message}` : ""}` } });
    });
    await tellCustomer({ ...r, status: "approved" }, `quotation ${ref} approved`, `Thank you for approving quotation ${ref} (${formatINR(q.totalPaise)}). We will contact you to schedule the work${q.advancePercent ? " and arrange the advance payment" : ""}.`);
    await tellStore(`Quotation ${ref} APPROVED by ${r.customerName}`, `${formatINR(q.totalPaise)}\n${r.customerName}, ${r.phone}\n\n${siteUrl(`/admin/quotes/${r.id}`)}`);
    return;
  }

  const status = action === "changes" ? "changes_requested" : "declined";
  await db.$transaction(async (tx) => {
    const ok = await tx.quotation.updateMany({ where: { id: q.id, status: "sent" }, data: { status, respondedAt: new Date(), response: input.message } });
    if (ok.count !== 1) throw new QuoteError("This quotation was just changed. Please refresh the page.");
    await tx.quoteRequest.update({ where: { id: r.id }, data: { status } });
    await tx.quoteEvent.create({ data: { requestId: r.id, status, note: action === "changes" ? `Changes requested on ${ref}: ${input.message}` : `Quotation ${ref} declined${input.message ? `: ${input.message}` : "."}` } });
  });
  await tellStore(`Quotation ${ref}: ${action === "changes" ? "changes requested" : "declined"} by ${r.customerName}`, `${input.message}\n\n${siteUrl(`/admin/quotes/${r.id}`)}`);
}

/** Staff record an approval the customer gave by phone, WhatsApp, email or in person. */
export async function recordApproval(quotationId: number, by: { staffId: number; note: string }) {
  const q = await db.quotation.findUniqueOrThrow({ where: { id: quotationId }, include: { request: true } });
  if (q.status !== "sent" && q.status !== "changes_requested") throw new QuoteError("Only a sent quotation can be marked approved.");
  if (!["quoted", "changes_requested"].includes(q.request.status)) throw new QuoteError("This request is not waiting for an answer.");
  const latest = await db.quotation.findFirst({ where: { requestId: q.requestId, status: { not: "draft" } }, orderBy: { version: "desc" } });
  if (latest?.id !== q.id) throw new QuoteError("Only the latest sent version can be approved.");
  await db.$transaction(async (tx) => {
    await tx.quotation.update({ where: { id: q.id }, data: { status: "approved", respondedAt: new Date(), acceptedName: by.note, approvedVia: "staff" } });
    await tx.quoteRequest.update({ where: { id: q.requestId }, data: { status: "approved" } });
    await tx.quoteEvent.create({ data: { requestId: q.requestId, status: "approved", byUserId: by.staffId, note: `Quotation ${quoteRef(q.request.number, q.version)} approved (${by.note}).` } });
  });
}

// ── Turning an approved quotation into an order ─────────────

/** "12.5 sq ft" style quantity for item names. */
const qtyText = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("en-IN", { maximumFractionDigits: 3 }));

export async function convertToOrder(requestId: number, by: { staffId: number }) {
  const r = await db.quoteRequest.findUniqueOrThrow({ where: { id: requestId }, include: { quotations: { where: { status: "approved" }, include: { items: { orderBy: { sortOrder: "asc" } } }, orderBy: { version: "desc" }, take: 1 }, orders: { where: { status: { not: "cancelled" } }, select: { number: true } } } });
  const q = r.quotations[0];
  if (!q) throw new QuoteError("There is no approved quotation to turn into an order.");
  if (r.orders.length) throw new QuoteError(`Order ${r.orders[0].number} already exists for this quotation.`);
  const mode = paymentMode();
  const ref = quoteRef(r.number, q.version);

  const order = await db.$transaction(async (tx) => {
    // Two clicks at the same moment must not make two orders.
    const first = await tx.quoteRequest.updateMany({ where: { id: r.id, status: r.status, orders: { none: { status: { not: "cancelled" } } } }, data: { status: "converted" } });
    if (first.count === 0) throw new QuoteError("This request was just changed. Please reload the page.");
    const seq = await nextSequence(tx, "order");
    const o = await tx.order.create({
      data: {
        number: `ORD-${100000 + seq}`,
        accessToken: randomBytes(24).toString("base64url"),
        userId: r.userId,
        customerName: r.customerName,
        email: r.email,
        phone: r.phone,
        shipName: r.customerName,
        shipPhone: r.phone,
        shipLine1: r.siteLine1,
        shipLine2: r.siteLine2,
        shipLandmark: r.siteLandmark,
        shipCity: r.siteCity,
        shipState: r.siteState,
        shipPincode: r.sitePincode,
        buyerGstin: r.gstin,
        buyerCompany: r.companyName,
        subtotalPaise: q.taxablePaise,
        taxablePaise: q.taxablePaise,
        taxPaise: q.taxPaise,
        cgstPaise: q.cgstPaise,
        sgstPaise: q.sgstPaise,
        igstPaise: q.igstPaise,
        deliveryPaise: 0,
        totalPaise: q.totalPaise,
        taxType: q.taxType,
        sellerState: q.sellerState,
        customerNote: `From quotation ${ref}.`,
        isTest: mode.provider !== "none" && mode.isTest,
        quoteRequestId: r.id,
        items: {
          create: q.items.map((it, i) => {
            // Whole quantities that divide evenly keep their quantity; others become one line for the whole amount.
            const whole = Number.isInteger(it.quantity) && it.quantity > 0 && it.taxablePaise % it.quantity === 0;
            return {
              name: whole ? it.description : `${it.description} (${qtyText(it.quantity)} ${it.unit})`,
              variantName: it.details.slice(0, 120),
              sku: `${ref}/${i + 1}`,
              hsnCode: it.hsnSac,
              unit: whole ? it.unit : "lot",
              quantity: whole ? it.quantity : 1,
              unitPricePaise: whole ? it.taxablePaise / it.quantity : it.taxablePaise,
              priceIncludesTax: false,
              gstRate: it.gstRate,
              taxablePaise: it.taxablePaise,
              taxPaise: it.taxPaise,
              totalPaise: it.totalPaise,
            };
          }),
        },
        history: { create: { status: "pending_payment", note: `Order created from approved quotation ${ref}. Waiting for payment.`, byUserId: by.staffId } },
      },
    });
    await tx.quoteEvent.create({ data: { requestId: r.id, status: "converted", byUserId: by.staffId, note: `Order ${o.number} created for ${formatINR(q.totalPaise)}.` } });
    return o;
  });

  let payable = false;
  if (mode.provider !== "none") {
    try {
      await startPayment(order.id);
      payable = true;
    } catch (e) {
      if (!(e instanceof CheckoutError)) console.error("Could not start payment for quotation order", e);
    }
  }
  const { brandName } = await getSiteSettings();
  const res = await sendMail(
    order.email,
    `${brandName}: order ${order.number} for quotation ${ref}`,
    `Hello ${order.customerName},\n\nWe have created order ${order.number} for your approved quotation ${ref} (${formatINR(order.totalPaise)}).\n\n${payable ? `You can pay online here:\n${siteUrl(`/checkout/pay/${order.number}?t=${order.accessToken}`)}` : `View your order:\n${siteUrl(`/order/${order.number}?t=${order.accessToken}`)}\nWe will contact you about payment.`}\n`,
  );
  if (res.sent) await db.orderEvent.create({ data: { orderId: order.id, status: order.status, note: `Email sent to ${order.email} with the order link.` } });
  return { order, payable };
}

export const validUntilDefault = async () => addDays(today(), (await getSiteSettings()).quoteValidityDays);
