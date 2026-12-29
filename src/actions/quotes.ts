"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requestMeta, takeTurn } from "@/lib/auth";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { addressFromForm, addressSchema, fieldErrorsOf, type AddressInput } from "@/lib/address";
import { normaliseMobile } from "@/lib/india";
import { readAnswers } from "@/lib/booking-questions";
import { isYmd } from "@/lib/booking-dates";
import { readMeasurements } from "@/lib/quote-math";
import { BUDGETS, PROJECT_TYPES, TIMELINES } from "@/lib/quote-labels";
import { FileError, formFiles, MAX_QUOTE_FILES, prepareQuoteFiles } from "@/lib/quote-files";
import { addFiles, canViewQuote, createQuoteRequest, customerRespond, QuoteError, quoteLink, today, withdrawRequest } from "@/lib/quotes";
import { FOR_SALE } from "@/lib/for-sale";

export type QuoteFormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  phone: z.string().trim().transform((v, ctx) => {
    const m = normaliseMobile(v);
    if (!m) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number" });
    return m ?? "";
  }),
});

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Works out what the customer was looking at from the slugs in the form (never trusting a label sent by the browser). */
async function sourceOf(fd: FormData) {
  const product = str(fd, "product");
  if (product) {
    const p = await db.product.findFirst({ where: { slug: product, ...FOR_SALE }, select: { name: true, sku: true, slug: true } });
    if (p) return { label: `Product: ${p.name} (SKU ${p.sku})`, url: `/product/${p.slug}` };
  }
  const service = str(fd, "service");
  if (service) {
    const s = await db.service.findUnique({ where: { slug: service }, select: { name: true, category: { select: { slug: true } } } });
    if (s) return { label: `Service: ${s.name}`, url: `/services/${s.category.slug}` };
  }
  const category = str(fd, "category");
  if (category) {
    const c = await db.category.findUnique({ where: { slug: category }, select: { name: true, slug: true } });
    if (c) return { label: `Shop category: ${c.name}`, url: `/shop/${c.slug}` };
  }
  return { label: "", url: "" };
}

export async function createQuoteRequestAction(_prev: QuoteFormState, fd: FormData): Promise<QuoteFormState> {
  const customer = await getCurrentCustomer();
  const errors: Record<string, string> = {};

  const projectType = str(fd, "projectType");
  const type = PROJECT_TYPES[projectType];
  if (!type) errors.projectType = "Choose what the quotation is for";

  const { answers, errors: qErrors } = type ? readAnswers(type.questions, (k) => str(fd, k)) : { answers: [], errors: {} };
  Object.assign(errors, qErrors);
  const { rows: measurements, errors: mErrors } = type?.measure.use ? readMeasurements(fd) : { rows: [], errors: {} };
  Object.assign(errors, mErrors);

  const siteVisit = fd.get("siteVisit") === "on";
  const preferredDate = str(fd, "preferredDate");
  if (preferredDate && (!isYmd(preferredDate) || preferredDate < today())) errors.preferredDate = "Choose today or a later date";
  const timeline = str(fd, "timeline");
  if (!TIMELINES.includes(timeline)) errors.timeline = "Choose when you need it";
  const budget = str(fd, "budget");
  if (budget && !BUDGETS.includes(budget)) errors.budget = "Choose one of the options";

  const contact = contactSchema.safeParse({ name: str(fd, "contactName"), email: customer?.email ?? str(fd, "contactEmail"), phone: str(fd, "contactPhone") });
  if (!contact.success) for (const [k, v] of Object.entries(fieldErrorsOf(contact.error))) errors[`contact${k[0].toUpperCase()}${k.slice(1)}`] = v;

  let site: AddressInput | null = null;
  const savedId = Number(fd.get("savedAddressId")) || null;
  if (customer && savedId) {
    const saved = await db.address.findFirst({ where: { id: savedId, userId: customer.id } });
    const parsed = saved ? addressSchema.safeParse(saved) : null;
    if (!parsed?.success) return { message: "That saved address is incomplete or missing. Please enter the address." };
    site = parsed.data;
  } else {
    const parsed = addressSchema.safeParse(addressFromForm(fd));
    if (parsed.success) site = parsed.data;
    else Object.assign(errors, fieldErrorsOf(parsed.error));
  }
  const note = str(fd, "note").slice(0, 2000);

  if (Object.keys(errors).length || !type || !contact.success || !site) {
    return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  }

  // Slow down automated requests: at most 10 per hour from one connection.
  const { ip } = await requestMeta();
  const turn = await takeTurn("quote", ip);
  if (!turn) return { message: "Too many requests from this connection. Please call or message us instead." };

  let files;
  try {
    files = await prepareQuoteFiles(formFiles(fd), MAX_QUOTE_FILES);
  } catch (e) {
    await turn.giveBack();
    if (e instanceof FileError) return { message: e.message, fieldErrors: { files: e.message } };
    throw e;
  }

  let r;
  try {
    r = await createQuoteRequest({
      projectType,
      userId: customer?.id ?? null,
      contact: { ...contact.data, companyName: site.companyName, gstin: site.gstin },
      site,
      answers,
      measurements,
      siteVisit,
      preferredDate,
      timeline,
      budget,
      note,
      source: await sourceOf(fd),
      files,
    });
  } catch (e) {
    await turn.giveBack();
    if (e instanceof QuoteError) return { message: e.message };
    throw e;
  }

  if (customer && !savedId && fd.get("saveAddress") === "on") {
    const count = await db.address.count({ where: { userId: customer.id } });
    if (count < 10) await db.address.create({ data: { ...site, userId: customer.id, isDefault: count === 0 } });
  }
  redirect(`${quoteLink(r)}&new=1`);
}

// ── On the customer's quotation page ────────────────────────

async function ownRequest(fd: FormData) {
  const [r, customer] = await Promise.all([db.quoteRequest.findUnique({ where: { number: str(fd, "number") } }), getCurrentCustomer()]);
  if (!r || !canViewQuote(r, { customerId: customer?.id, token: str(fd, "t") })) return null;
  return r;
}

export async function respondToQuotationAction(_prev: QuoteFormState, fd: FormData): Promise<QuoteFormState> {
  const r = await ownRequest(fd);
  if (!r) return { message: "Quotation not found." };
  const action = str(fd, "action");
  const quotationId = Number(fd.get("quotationId"));
  const q = await db.quotation.findFirst({ where: { id: quotationId, requestId: r.id } });
  if (!q || !["approve", "changes", "decline"].includes(action)) return { message: "Quotation not found." };
  const name = str(fd, "acceptedName").slice(0, 80);
  const message = str(fd, "message").slice(0, 1500);
  if (action === "approve") {
    const errors: Record<string, string> = {};
    if (name.length < 2) errors.acceptedName = "Type your full name to approve";
    if (fd.get("confirm") !== "on") errors.confirm = "Please confirm";
    if (Object.keys(errors).length) return { message: "Please complete the approval.", fieldErrors: errors };
  }
  if (action === "changes" && message.length < 5) return { message: "Tell us what you would like changed.", fieldErrors: { message: "Required" } };
  try {
    const { ip } = await requestMeta();
    await customerRespond(q.id, action as "approve" | "changes" | "decline", { name, message, ip });
  } catch (e) {
    if (e instanceof QuoteError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/quote/${r.number}`);
  return {
    ok: true,
    message:
      action === "approve"
        ? "Thank you, you have approved this quotation. We will contact you to schedule the work."
        : action === "changes"
          ? "Thank you. We will send you a revised quotation."
          : "You have declined this quotation. Thank you for letting us know.",
  };
}

export async function customerAddQuoteFilesAction(_prev: QuoteFormState, fd: FormData): Promise<QuoteFormState> {
  const r = await ownRequest(fd);
  if (!r) return { message: "Quotation not found." };
  if (!["new", "reviewing", "quoted", "changes_requested"].includes(r.status)) return { message: "Files can be added while the quotation is being prepared." };
  const files = formFiles(fd);
  if (!files.length) return { message: "Choose at least one file." };
  const have = await db.quoteFile.count({ where: { requestId: r.id, uploadedBy: "customer" } });
  try {
    await addFiles(r.id, await prepareQuoteFiles(files, MAX_QUOTE_FILES - have), "customer");
  } catch (e) {
    if (e instanceof FileError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/quote/${r.number}`);
  return { ok: true, message: "Files added." };
}

export async function withdrawQuoteAction(_prev: QuoteFormState, fd: FormData): Promise<QuoteFormState> {
  const r = await ownRequest(fd);
  if (!r) return { message: "Quotation not found." };
  try {
    await withdrawRequest(r.id, str(fd, "reason").slice(0, 300));
  } catch (e) {
    if (e instanceof QuoteError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/quote/${r.number}`);
  return { ok: true, message: "Your request has been withdrawn." };
}
