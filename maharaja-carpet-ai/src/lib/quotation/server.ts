import "server-only";
import { cache } from "react";
import type { Prisma, QuotationSetting, SalesQuotation, SalesQuotationItem } from "@/generated/prisma/client";
import type { StaffUser } from "@/lib/auth";
import { addDays, istParts } from "@/lib/booking-dates";
import { db } from "@/lib/db";
import { paiseToRupeesInput } from "@/lib/money";
import { nextSequence } from "@/lib/orders";
import { getSiteSettings } from "@/lib/settings";
import { keepWebsiteLogo } from "./files";
import { fillNumber, numberSeries, subjectFrom } from "./labels";
import { emptyCustomer, missingForFinal, moneyTotals, parseCharges, readEditor, templateSchema, type CustomerState, type EditorState, type Errors } from "./editor";
import type { PriceMode, TaxType } from "./calc";

type Tx = Prisma.TransactionClient;
export class QuotationError extends Error {}

export const today = () => istParts(new Date()).ymd;

/* ---------------- Settings and the company details on the PDF ---------------- */

export const getQuotationSettings = cache(async (): Promise<QuotationSetting> => {
  const s = await db.quotationSetting.findUnique({ where: { id: 1 } });
  return s ?? db.quotationSetting.create({ data: { id: 1, companyName: (await getSiteSettings()).brandName } });
});

export type Company = {
  companyName: string; address: string; state: string; phone: string; email: string; gstin: string;
  /** "mark" = the N drawn on the website, a file name in storage/quotation, or "" for no logo */
  logo: string; signatureFile: string; signatoryName: string; colour: string;
  bank: { accountName: string; name: string; branch: string; accountNumber: string; ifsc: string; upi: string };
};

export async function companyFrom(s: QuotationSetting): Promise<Company> {
  const logo = s.logoMode === "none" ? "" : s.logoMode === "own" ? s.logoFile : ((await keepWebsiteLogo((await getSiteSettings()).logoUrl)) ?? "mark");
  return {
    companyName: s.companyName, address: s.address, state: s.state, phone: s.phone, email: s.email, gstin: s.gstin,
    logo, signatureFile: s.signatureFile, signatoryName: s.signatoryName, colour: s.pdfColour,
    bank: { accountName: s.bankAccountName, name: s.bankName, branch: s.bankBranch, accountNumber: s.bankAccountNumber, ifsc: s.bankIfsc, upi: s.bankUpi },
  };
}

/** Drafts show today's company details; a finalised quotation keeps the ones it was issued with. */
export async function companyOf(q: Pick<SalesQuotation, "company">): Promise<Company> {
  return q.company ? (JSON.parse(q.company) as Company) : companyFrom(await getQuotationSettings());
}

/* ---------------- Starting a form ---------------- */

const blank = (s: QuotationSetting, staffName: string): EditorState => {
  const date = today();
  return {
    contactId: null, websiteUserId: null, saveCustomer: true, customer: emptyCustomer(s.state), customerRef: "",
    date, validUntil: addDays(date, s.validityDays), subject: "", reference: "", preparedBy: staffName, intro: s.intro,
    gstTerms: s.gstTerms, deliveryTerms: s.deliveryTerms, paymentTerms: s.paymentTerms, installationTerms: s.installationTerms, otherTerms: s.otherTerms,
    internalNote: "", priceMode: "exclusive", taxMode: "auto", discountKind: "percent", discountValue: "", charges: [], items: [],
    showItemGst: s.showItemGst, showBank: s.showBank, roundOff: s.roundOff,
  };
};

const contactFields = ["name", "contactPerson", "phone", "email", "gstin", "billAddress", "billCity", "billState", "billPincode", "shipSame", "shipAddress", "shipCity", "shipState", "shipPincode"] as const;
export const customerOf = (c: Record<(typeof contactFields)[number], string | boolean>) => Object.fromEntries(contactFields.map((k) => [k, c[k]])) as CustomerState;

/** A website account with its default address, as a starting point for a customer. */
export async function customerFromAccount(userId: number): Promise<{ contactId: number | null; customer: CustomerState } | null> {
  const u = await db.user.findFirst({ where: { id: userId, kind: "customer" }, include: { quoteContact: true, addresses: { orderBy: [{ isDefault: "desc" }, { id: "desc" }], take: 1 } } });
  if (!u) return null;
  if (u.quoteContact) return { contactId: u.quoteContact.id, customer: customerOf(u.quoteContact) };
  const a = u.addresses[0];
  return {
    contactId: null,
    customer: {
      ...emptyCustomer(a?.state ?? ""),
      name: a?.companyName || u.name, contactPerson: a?.companyName ? u.name : "", phone: u.phone || a?.phone || "", email: u.email, gstin: a?.gstin ?? "",
      billAddress: a ? [a.line1, a.line2, a.landmark && `Near ${a.landmark}`].filter(Boolean).join(", ") : "", billCity: a?.city ?? "", billPincode: a?.pincode ?? "",
    },
  };
}

export async function newEditor(staff: StaffUser, from: { template?: number; contact?: number } = {}): Promise<EditorState> {
  const s = await getQuotationSettings();
  let state = blank(s, staff.name);
  const tpl = from.template ? await db.salesQuotationTemplate.findUnique({ where: { id: from.template } }) : null;
  if (tpl) state = { ...state, ...readTemplate(tpl.data, s) };
  const c = from.contact ? await db.quoteContact.findUnique({ where: { id: from.contact } }) : null;
  if (c) state = { ...state, contactId: c.id, customer: customerOf(c), saveCustomer: false };
  return state;
}

/** A stored template. Terms left empty use the current standard terms. */
export function readTemplate(json: string, s: QuotationSetting) {
  let raw: unknown = {};
  try {
    raw = JSON.parse(json);
  } catch {
    // a damaged template starts empty
  }
  const p = templateSchema.safeParse(raw);
  const v = p.success ? p.data : templateSchema.parse({});
  return { ...v, intro: v.intro || s.intro, gstTerms: v.gstTerms || s.gstTerms, deliveryTerms: v.deliveryTerms || s.deliveryTerms, paymentTerms: v.paymentTerms || s.paymentTerms, installationTerms: v.installationTerms || s.installationTerms, otherTerms: v.otherTerms || s.otherTerms };
}

export type FullQuotation = SalesQuotation & { items: SalesQuotationItem[] };
const text = (n: number | null) => (n == null ? "" : String(n));

/** A saved quotation back in the form's shape. */
export function editorFrom(q: FullQuotation): EditorState {
  return {
    contactId: q.contactId, websiteUserId: null, saveCustomer: false,
    customer: {
      name: q.customerName, contactPerson: q.contactPerson, phone: q.phone, email: q.email, gstin: q.gstin,
      billAddress: q.billAddress, billCity: q.billCity, billState: q.billState, billPincode: q.billPincode,
      shipSame: q.shipSame, shipAddress: q.shipAddress, shipCity: q.shipCity, shipState: q.shipState, shipPincode: q.shipPincode,
    },
    customerRef: q.customerRef, date: q.date, validUntil: q.validUntil, subject: q.subject, reference: q.reference, preparedBy: q.preparedBy, intro: q.intro,
    gstTerms: q.gstTerms, deliveryTerms: q.deliveryTerms, paymentTerms: q.paymentTerms, installationTerms: q.installationTerms, otherTerms: q.otherTerms, internalNote: q.internalNote,
    priceMode: q.priceMode as PriceMode, taxMode: q.taxMode as EditorState["taxMode"],
    discountKind: q.discountFixedPaise > 0 ? "amount" : "percent",
    discountValue: q.discountFixedPaise > 0 ? paiseToRupeesInput(q.discountFixedPaise) : q.discountPercent > 0 ? String(q.discountPercent) : "",
    charges: parseCharges(q.charges).map((c, i) => ({ key: `c${i}`, label: c.label, amount: paiseToRupeesInput(c.amountPaise), gstRate: text(c.gstRate) })),
    items: q.items.map((i) => ({
      key: `i${i.id}`, catalogItemId: i.catalogItemId, groupName: i.groupName, name: i.name, description: i.description, kind: i.kind === "service" ? "service" : "goods",
      hsnSac: i.hsnSac, unit: i.unit, quantity: String(i.quantity), rate: paiseToRupeesInput(i.ratePaise), discount: i.discountPercent ? String(i.discountPercent) : "", gstRate: text(i.gstRate),
    })),
    showItemGst: q.showItemGst, showBank: q.showBank, roundOff: q.roundOff,
  };
}

/* ---------------- Saving ---------------- */

/** The form as database fields, with everything worked out again on the server. */
export function recordFrom(s: EditorState, sellerState: string) {
  const r = readEditor(s, sellerState);
  const c = r.customer;
  const { name, ...rest } = c;
  const tidy = (v: string) => v.replace(/\r\n?/g, "\n").trim();
  return {
    errors: r.errors,
    customer: c,
    fields: {
      date: s.date, validUntil: s.validUntil, subject: tidy(s.subject), intro: tidy(s.intro), reference: tidy(s.reference), preparedBy: tidy(s.preparedBy),
      customerName: name, ...rest, customerRef: tidy(s.customerRef),
      gstTerms: tidy(s.gstTerms), deliveryTerms: tidy(s.deliveryTerms), paymentTerms: tidy(s.paymentTerms), installationTerms: tidy(s.installationTerms), otherTerms: tidy(s.otherTerms), internalNote: tidy(s.internalNote),
      priceMode: s.priceMode, taxMode: s.taxMode, taxType: r.taxType, sellerState,
      discountPercent: r.discountPercent, discountFixedPaise: r.discountFixedPaise, charges: JSON.stringify(r.charges),
      showItemGst: s.showItemGst, showBank: s.showBank, roundOff: s.roundOff,
      subtotalPaise: r.totals.subtotal, discountPaise: r.totals.discount, chargesPaise: r.totals.chargesTotal, taxablePaise: r.totals.taxable,
      cgstPaise: r.totals.cgst, sgstPaise: r.totals.sgst, igstPaise: r.totals.igst, taxPaise: r.totals.tax, roundOffPaise: r.totals.roundOff, totalPaise: r.totals.total,
    },
    items: r.items.map((it, i) => {
      const a = r.totals.lines[i];
      return { ...it, amountPaise: a.amount, discountPaise: a.discount, taxablePaise: a.taxable, taxPaise: a.tax, totalPaise: a.total, sortOrder: i };
    }),
  };
}

/** Totals of a stored quotation with the per-line and per-rate detail that isn't stored. */
export function totalsOf(q: Pick<SalesQuotation, "charges" | "discountPercent" | "discountFixedPaise" | "priceMode" | "taxType" | "roundOff"> & { items: Pick<SalesQuotationItem, "quantity" | "ratePaise" | "discountPercent" | "gstRate">[] }) {
  const charges = parseCharges(q.charges);
  const t = moneyTotals(
    { items: q.items as never, charges, discountPercent: q.discountPercent, discountFixedPaise: q.discountFixedPaise },
    { priceMode: q.priceMode as PriceMode, taxType: q.taxType as TaxType, roundOff: q.roundOff },
  );
  return { ...t, chargeRows: charges };
}

async function newNumber(tx: Tx, format: string, ymd: string) {
  const series = numberSeries(format, ymd);
  for (;;) {
    const number = fillNumber(series, await nextSequence(tx, `quotation:${series}`));
    if (!(await tx.salesQuotation.findUnique({ where: { number }, select: { id: true } }))) return number;
  }
}

/** The number the next new quotation would get, for showing only. */
export async function upcomingNumber(format: string, ymd: string) {
  const series = numberSeries(format, ymd);
  const s = await db.sequence.findUnique({ where: { key: `quotation:${series}` } });
  return fillNumber(series, (s?.value ?? 0) + 1);
}

const digits = (s: string) => s.replace(/\D/g, "").slice(-10);

/** Links the quotation to a saved customer, adding or updating that customer when asked. */
async function contactFor(tx: Tx, s: EditorState, c: CustomerState, seeAccounts: boolean) {
  if (s.contactId) {
    const found = await tx.quoteContact.findUnique({ where: { id: s.contactId }, select: { id: true } });
    if (found) {
      if (s.saveCustomer) await tx.quoteContact.update({ where: { id: found.id }, data: c });
      return found.id;
    }
  }
  if (!s.saveCustomer) return null;
  const account = s.websiteUserId && seeAccounts ? await tx.user.findFirst({ where: { id: s.websiteUserId, kind: "customer" }, include: { quoteContact: { select: { id: true } } } }) : null;
  // The same name with the same phone or email is the same customer: no second entry.
  const alike = await tx.quoteContact.findMany({ where: { OR: [...(c.phone ? [{ phone: { contains: digits(c.phone).slice(-4) } }] : []), ...(c.email ? [{ email: c.email }] : [])] }, take: 200 });
  const same = account?.quoteContact ?? ((c.phone || c.email) && alike.find((x) => x.name.toLowerCase() === c.name.toLowerCase() && ((c.phone && digits(x.phone) === digits(c.phone)) || (c.email && x.email.toLowerCase() === c.email.toLowerCase()))));
  if (same) {
    await tx.quoteContact.update({ where: { id: same.id }, data: { ...c, isActive: true } });
    return same.id;
  }
  return (await tx.quoteContact.create({ data: { ...c, userId: account?.id ?? null } })).id;
}

const event = (staff: StaffUser, action: string, note = "") => ({ action, note, byUserId: staff.id, byName: staff.name });
export const addEvent = (tx: Tx, quotationId: number, staff: StaffUser, action: string, note = "") => tx.salesQuotationEvent.create({ data: { quotationId, ...event(staff, action, note) } });

export type SaveResult = { errors: Errors } | { id: number; number: string; stamp: number; contactId: number | null };

/** Creates a draft, or saves one. `stamp` is the version the form was opened with, so two people can't overwrite each other. */
export async function saveDraft(s: EditorState, staff: StaffUser, o: { id: number | null; stamp: number | null; seeAccounts: boolean }): Promise<SaveResult> {
  const settings = await getQuotationSettings();
  const r = recordFrom(s, settings.state);
  if (Object.keys(r.errors).length) return { errors: r.errors };
  return db.$transaction(async (tx) => {
    const old = o.id ? await tx.salesQuotation.findUnique({ where: { id: o.id } }) : null;
    if (o.id && !old) throw new QuotationError("This quotation no longer exists.");
    if (old && old.status !== "draft") throw new QuotationError("This quotation is finalised and can't be changed. Create a revision instead.");
    if (old && o.stamp !== old.updatedAt.getTime()) throw new QuotationError("Someone else saved this draft after you opened it. Open it again in a new tab to see their version before saving yours.");
    const known = new Map((await tx.quoteCatalogItem.findMany({ where: { id: { in: r.items.flatMap((i) => i.catalogItemId ?? []) } }, select: { id: true, group: { select: { name: true, parent: { select: { name: true } } } } } })).map((x) => [x.id, x.group.parent?.name ?? x.group.name]));
    const items = r.items.map((i) => ({ ...i, catalogItemId: i.catalogItemId && known.has(i.catalogItemId) ? i.catalogItemId : null, groupName: (i.catalogItemId && known.get(i.catalogItemId)) || i.groupName }));
    const contactId = await contactFor(tx, s, r.customer, o.seeAccounts);
    const data = { ...r.fields, contactId };
    if (old) {
      await tx.salesQuotationItem.deleteMany({ where: { quotationId: old.id } });
      // A changed draft needs a new approval.
      const again = old.approval === "requested" || old.approval === "approved";
      const q = await tx.salesQuotation.update({ where: { id: old.id }, data: { ...data, ...(again ? { approval: "none", approvedById: null, approvalNote: "" } : {}), items: { create: items } } });
      if (again) await addEvent(tx, q.id, staff, "changed", "Changed after approval was asked for or given, so it needs approval again.");
      return { id: q.id, number: q.number, stamp: q.updatedAt.getTime(), contactId };
    }
    const number = await newNumber(tx, settings.numberFormat, s.date);
    const q = await tx.salesQuotation.create({ data: { ...data, number, baseNumber: number, createdById: staff.id, items: { create: items }, events: { create: event(staff, "created") } } });
    return { id: q.id, number, stamp: q.updatedAt.getTime(), contactId };
  });
}

const full = { items: { orderBy: { sortOrder: "asc" } } } satisfies Prisma.SalesQuotationInclude;
export const loadQuotation = (id: number) => db.salesQuotation.findUnique({ where: { id }, include: full });

async function mustLoad(tx: Tx, id: number) {
  const q = await tx.salesQuotation.findUnique({ where: { id }, include: full });
  if (!q) throw new QuotationError("This quotation no longer exists.");
  return q;
}

/** Locks a draft: the company details are copied in and nothing on it can change any more. */
export async function finalise(id: number, staff: StaffUser, canApprove: boolean) {
  const settings = await getQuotationSettings();
  const company = JSON.stringify(await companyFrom(settings));
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status !== "draft") throw new QuotationError("This quotation is already finalised.");
    if (settings.requireApproval && !canApprove && q.approval !== "approved") throw new QuotationError("A manager has to approve this quotation first. Use “Ask for approval”.");
    if (!settings.companyName || !settings.state) throw new QuotationError("Fill in the company name and state in Company Quotation Settings first.");
    const missing = missingForFinal({ items: q.items, charges: parseCharges(q.charges) });
    if (missing.length) throw new QuotationError(missing.join(" "));
    if (q.validUntil < today()) throw new QuotationError("The validity date has passed. Edit the draft and choose a later date.");
    if (q.sellerState !== settings.state) throw new QuotationError("The company's state changed after this draft was saved. Open the draft and save it again, so GST is worked out correctly.");
    await tx.salesQuotation.update({ where: { id }, data: { status: "final", finalisedAt: new Date(), company, subject: q.subject || subjectFrom(q.items) } });
    if (q.previousId) {
      const before = await tx.salesQuotation.update({ where: { id: q.previousId }, data: { supersededAt: new Date() } });
      await addEvent(tx, before.id, staff, "replaced", `Replaced by ${q.number}`);
    }
    await addEvent(tx, id, staff, "finalised");
    return q.number;
  });
}

const copied = ["customerName", "contactPerson", "phone", "email", "gstin", "billAddress", "billCity", "billState", "billPincode", "shipSame", "shipAddress", "shipCity", "shipState", "shipPincode", "customerRef", "contactId", "subject", "intro", "reference", "gstTerms", "deliveryTerms", "paymentTerms", "installationTerms", "otherTerms", "priceMode", "taxMode", "taxType", "sellerState", "discountPercent", "discountFixedPaise", "charges", "showItemGst", "showBank", "roundOff", "subtotalPaise", "discountPaise", "chargesPaise", "taxablePaise", "cgstPaise", "sgstPaise", "igstPaise", "taxPaise", "roundOffPaise", "totalPaise"] as const;

/** A new draft with the same customer, items, prices and terms. The original is not touched. */
async function copyOf(tx: Tx, q: FullQuotation, staff: StaffUser, settings: QuotationSetting, own: { number: string; baseNumber: string; revision?: number; previousId?: number }, action: string, note: string) {
  const same = Object.fromEntries(copied.map((k) => [k, q[k]])) as Pick<SalesQuotation, (typeof copied)[number]>;
  const date = today();
  const items = q.items.map(({ id: _id, quotationId: _q, ...i }) => i);
  return tx.salesQuotation.create({
    data: { ...same, ...own, date, validUntil: addDays(date, settings.validityDays), preparedBy: staff.name, createdById: staff.id, internalNote: q.internalNote, items: { create: items }, events: { create: event(staff, action, note) } },
  });
}

export async function duplicate(id: number, staff: StaffUser) {
  const settings = await getQuotationSettings();
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    const number = await newNumber(tx, settings.numberFormat, today());
    return (await copyOf(tx, q, staff, settings, { number, baseNumber: number }, "created", `Copied from ${q.number}`)).id;
  });
}

export async function revise(id: number, staff: StaffUser) {
  const settings = await getQuotationSettings();
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status === "draft") throw new QuotationError("A draft can be edited directly. No revision is needed.");
    const next = await tx.salesQuotation.findUnique({ where: { previousId: id } });
    if (next) throw new QuotationError(`A revision already exists: ${next.number}.`);
    const last = await tx.salesQuotation.aggregate({ where: { baseNumber: q.baseNumber }, _max: { revision: true } });
    const revision = (last._max.revision ?? 0) + 1;
    const r = await copyOf(tx, q, staff, settings, { number: `${q.baseNumber}-R${revision}`, baseNumber: q.baseNumber, revision, previousId: q.id }, "created", `Revision of ${q.number}`);
    await addEvent(tx, q.id, staff, "revision", `Revision ${r.number} started`);
    return r.id;
  });
}

export async function removeDraft(id: number) {
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status !== "draft") throw new QuotationError("Only drafts can be deleted. Finalised quotations are kept as a record.");
    await tx.salesQuotation.delete({ where: { id } });
    return q.number;
  });
}

const OUTCOMES = { accepted: "accepted", rejected: "rejected", sent: "sent" } as const;
/** Staff record what the customer answered, or that the quotation was handed over. */
export async function setOutcome(id: number, staff: StaffUser, to: keyof typeof OUTCOMES, note: string) {
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status === "draft") throw new QuotationError("Finalise the quotation first.");
    if (q.supersededAt) throw new QuotationError("A newer revision replaced this quotation. Record the answer there.");
    if (q.status === to) throw new QuotationError("Nothing to change: it already has this status.");
    const now = new Date();
    const reopened = to === "sent" && (q.status === "accepted" || q.status === "rejected");
    await tx.salesQuotation.update({ where: { id }, data: { status: to, sentAt: q.sentAt ?? now, respondedAt: to === "sent" ? null : now, responseNote: to === "sent" ? "" : note } });
    await addEvent(tx, id, staff, reopened ? "reopened" : to, note);
    return q.number;
  });
}

export async function askApproval(id: number, staff: StaffUser) {
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status !== "draft") throw new QuotationError("This quotation is already finalised.");
    const missing = missingForFinal({ items: q.items, charges: parseCharges(q.charges) });
    if (missing.length) throw new QuotationError(missing.join(" "));
    await tx.salesQuotation.update({ where: { id }, data: { approval: "requested", approvalNote: "" } });
    await addEvent(tx, id, staff, "approval-asked");
    return q.number;
  });
}

export async function decideApproval(id: number, staff: StaffUser, approve: boolean, note: string) {
  return db.$transaction(async (tx) => {
    const q = await mustLoad(tx, id);
    if (q.status !== "draft" || q.approval !== "requested") throw new QuotationError("This quotation is not waiting for approval.");
    if (!approve && !note) throw new QuotationError("Write what has to change.");
    await tx.salesQuotation.update({ where: { id }, data: { approval: approve ? "approved" : "returned", approvalNote: note, approvedById: approve ? staff.id : null } });
    await addEvent(tx, id, staff, approve ? "approved" : "returned", note);
    return q.number;
  });
}
