"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { BookingError, createJobFromQuote } from "@/lib/bookings";
import { readQuoteItems } from "@/lib/quote-math";
import { isYmd } from "@/lib/booking-dates";
import { formatINR } from "@/lib/money";
import { FileError, formFiles, MAX_QUOTE_FILES, prepareQuoteFiles } from "@/lib/quote-files";
import { addFiles, convertToOrder, deleteDraft, QuoteError, recordApproval, saveDraft, sendQuotation, setRequestStatus } from "@/lib/quotes";

export type AdminQuoteState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string>; quotationId?: number } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = (id: number) => {
  revalidatePath(`/admin/quotes/${id}`);
  revalidatePath("/admin/quotes");
};

async function run(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof QuoteError || e instanceof BookingError || e instanceof FileError) return e.message;
    throw e;
  }
}

export async function quoteStatusAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  const to = str(fd, "to") as "reviewing" | "closed" | "reopen";
  if (!["reviewing", "closed", "reopen"].includes(to)) return { message: "Unknown action." };
  const err = await run(() => setRequestStatus(id, to, { staffId: staff.id, reason: str(fd, "reason").slice(0, 300) }));
  if (err) return { message: err, fieldErrors: to === "closed" ? { reason: err } : undefined };
  await logActivity(staff.id, "update", "QuoteRequest", id, `Quotation request ${to === "closed" ? "closed" : to === "reopen" ? "reopened" : "marked being prepared"}`);
  done(id);
  return { ok: true, message: to === "closed" ? "Request closed." : to === "reopen" ? "Request reopened." : "Marked as being prepared." };
}

export async function quoteAssignAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  const to = Number(fd.get("assignedToId")) || null;
  if (to && !(await db.user.findFirst({ where: { id: to, kind: "staff", isActive: true }, select: { id: true } }))) return { message: "Choose an active staff member." };
  await db.quoteRequest.update({ where: { id }, data: { assignedToId: to } });
  await db.quoteEvent.create({ data: { requestId: id, status: (await db.quoteRequest.findUniqueOrThrow({ where: { id } })).status, note: to ? "Assigned to a team member." : "Unassigned.", internal: true, byUserId: staff.id } });
  done(id);
  return { ok: true, message: to ? "Assigned." : "Unassigned." };
}

export async function quoteNoteAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  await db.quoteRequest.update({ where: { id }, data: { adminNote: str(fd, "adminNote").slice(0, 4000) } });
  done(id);
  return { ok: true, message: "Note saved." };
}

/** Saves the quotation builder as a draft; with intent=send it is sent to the customer straight after. */
export async function saveQuotationAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const requestId = Number(fd.get("requestId"));
  const quotationId = Number(fd.get("quotationId")) || null;
  const { items, errors } = readQuoteItems(fd);
  const validUntil = str(fd, "validUntil");
  const advance = Number(fd.get("advancePercent") || 0);
  if (!isYmd(validUntil)) errors.validUntil = "Choose a date";
  if (!Number.isInteger(advance) || advance < 0 || advance > 100) errors.advancePercent = "0 to 100";
  if (items.length === 0 && !Object.keys(errors).some((k) => k.startsWith("it_"))) errors.items = "Add at least one item";
  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };

  let saved: { id: number; version: number } | undefined;
  const err = await run(async () => {
    saved = await saveDraft(
      requestId,
      { title: str(fd, "title").slice(0, 150), validUntil, advancePercent: advance, terms: str(fd, "terms").slice(0, 6000), message: str(fd, "message").slice(0, 2000), items },
      { staffId: staff.id, quotationId },
    );
  });
  if (err || !saved) return { message: err ?? "Could not save." };

  if (fd.get("intent") === "send") {
    const sendErr = await run(() => sendQuotation(saved!.id, { staffId: staff.id }));
    if (sendErr) {
      done(requestId);
      return { message: `Saved as a draft, but not sent: ${sendErr}`, quotationId: saved.id };
    }
    const q = await db.quotation.findUniqueOrThrow({ where: { id: saved.id } });
    await logActivity(staff.id, "send", "Quotation", saved.id, `Sent quotation version ${q.version} for ${formatINR(q.totalPaise)}`);
    done(requestId);
    return { ok: true, message: `Version ${q.version} sent to the customer.`, quotationId: saved.id };
  }
  await logActivity(staff.id, quotationId ? "update" : "create", "Quotation", saved.id, `Saved draft quotation version ${saved.version}`);
  done(requestId);
  return { ok: true, message: `Draft version ${saved.version} saved. Preview the PDF, then send it.`, quotationId: saved.id };
}

export async function sendQuotationAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("quotationId"));
  const q = await db.quotation.findUnique({ where: { id } });
  if (!q) return { message: "Quotation not found." };
  const err = await run(() => sendQuotation(id, { staffId: staff.id }));
  if (err) return { message: err };
  await logActivity(staff.id, "send", "Quotation", id, `Sent quotation version ${q.version} for ${formatINR(q.totalPaise)}`);
  done(q.requestId);
  return { ok: true, message: "Sent to the customer." };
}

export async function deleteDraftAction(fd: FormData) {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("quotationId"));
  const q = await db.quotation.findUnique({ where: { id } });
  if (!q) return;
  const err = await run(() => deleteDraft(id));
  if (!err) await logActivity(staff.id, "delete", "Quotation", id, `Deleted draft quotation version ${q.version}`);
  done(q.requestId);
}

export async function recordApprovalAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("quotationId"));
  const note = str(fd, "note").slice(0, 200);
  if (note.length < 5) return { message: "Say how the customer approved, e.g. “WhatsApp message from Mr Rao on 14 Dec”.", fieldErrors: { note: "Required" } };
  const q = await db.quotation.findUnique({ where: { id } });
  if (!q) return { message: "Quotation not found." };
  const err = await run(() => recordApproval(id, { staffId: staff.id, note }));
  if (err) return { message: err };
  await logActivity(staff.id, "approve", "Quotation", id, `Recorded customer approval of quotation version ${q.version}: ${note}`);
  done(q.requestId);
  return { ok: true, message: "Approval recorded." };
}

export async function convertToOrderAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  let res: Awaited<ReturnType<typeof convertToOrder>> | undefined;
  const err = await run(async () => {
    res = await convertToOrder(id, { staffId: staff.id });
  });
  if (err || !res) return { message: err ?? "Could not create the order." };
  await logActivity(staff.id, "create", "Order", res.order.id, `Created order ${res.order.number} from a quotation`);
  done(id);
  revalidatePath("/admin/orders");
  return {
    ok: true,
    message: `Order ${res.order.number} created.${res.payable ? " The customer can pay online from their quotation page or the emailed link." : " Online payment isn't available right now, so collect payment another way."}`,
  };
}

export async function createJobAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  const date = str(fd, "date");
  const slotId = Number(fd.get("slotId"));
  if (!isYmd(date) || !slotId) return { message: "Choose a date and a slot.", fieldErrors: { date: isYmd(date) ? "" : "Choose a date", slotId: slotId ? "" : "Choose a slot" } };
  let number = "";
  const err = await run(async () => {
    const b = await createJobFromQuote(
      id,
      { date, slotId, title: str(fd, "title").slice(0, 150), assigneeId: Number(fd.get("assigneeId")) || null, note: str(fd, "note").slice(0, 500), force: fd.get("force") === "on" },
      { staffId: staff.id },
    );
    number = b.number;
  });
  if (err) return { message: err };
  await logActivity(staff.id, "create", "Booking", number, `Scheduled job ${number} from a quotation`);
  done(id);
  revalidatePath("/admin/bookings");
  return { ok: true, message: `Job ${number} scheduled. It is in Bookings.` };
}

export async function staffQuoteFilesAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const id = Number(fd.get("requestId"));
  const files = formFiles(fd);
  if (!files.length) return { message: "Choose at least one file." };
  const have = await db.quoteFile.count({ where: { requestId: id, uploadedBy: "staff" } });
  const err = await run(async () => addFiles(id, await prepareQuoteFiles(files, MAX_QUOTE_FILES * 2 - have), "staff", staff.id));
  if (err) return { message: err };
  done(id);
  return { ok: true, message: "Files added. The customer can see them on their quotation page." };
}

export async function saveQuoteSettingsAction(_p: AdminQuoteState, fd: FormData): Promise<AdminQuoteState> {
  const staff = await requireStaff("quotes.edit");
  const days = Number(fd.get("quoteValidityDays"));
  if (!Number.isInteger(days) || days < 1 || days > 180) return { message: "Please correct the highlighted fields.", fieldErrors: { quoteValidityDays: "1 to 180 days" } };
  await db.siteSetting.update({ where: { id: 1 }, data: { quoteValidityDays: days, quoteTerms: str(fd, "quoteTerms").slice(0, 6000) } });
  await logActivity(staff.id, "update", "Settings", 1, "Changed quotation validity and standard terms");
  revalidatePath("/admin/quotes/settings");
  return { ok: true, message: "Saved. New quotations will use these." };
}
