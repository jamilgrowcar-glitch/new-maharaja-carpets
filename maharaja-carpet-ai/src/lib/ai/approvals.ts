import "server-only";
import { db } from "@/lib/db";
import { notify } from "@/lib/ai/notify";
import type { StaffUser } from "@/lib/auth";
import { formatINR, lowestPrice } from "@/lib/money";

/**
 * The owner's approval queue. The AI (and staff) prepare; only someone with "approvals.decide" says yes or no.
 * On "yes" the request is carried out here, with every value checked again at that moment. Kinds the system can't
 * carry out by itself (posting on Instagram, paying a refund at the bank) are recorded as approved, with a clear note
 * of what the person still has to do. Nothing is reported as done that wasn't.
 */

export const APPROVAL_KIND: Record<string, string> = {
  customer_message: "Message to a customer",
  quotation_final: "Finalise a quotation",
  price_change: "Price change",
  discount: "Discount",
  refund: "Refund",
  payment: "Payment action",
  booking_confirm: "Booking to confirm",
  bulk_campaign: "Bulk campaign",
  marketing_post: "Public marketing post",
};
export const APPROVAL_STATUS: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Rejected", done: "Done", failed: "Approved, but it failed", expired: "Expired" };

export async function createApproval(a: { kind: keyof typeof APPROVAL_KIND | string; title: string; summary?: string; payload: unknown; requestedBy: string; relatedType?: string; relatedId?: string; expiresInHours?: number }) {
  if (!APPROVAL_KIND[a.kind]) throw new Error(`Unknown approval kind ${a.kind}`);
  const r = await db.approvalRequest.create({
    data: {
      kind: a.kind,
      title: a.title.slice(0, 200),
      summary: (a.summary ?? "").slice(0, 2000),
      payload: JSON.stringify(a.payload ?? {}),
      requestedBy: a.requestedBy,
      relatedType: a.relatedType ?? "",
      relatedId: a.relatedId ?? "",
      expiresAt: a.expiresInHours ? new Date(Date.now() + a.expiresInHours * 3600_000) : null,
    },
  });
  await notify("approvals.decide", { kind: "approval", title: `Needs your approval: ${r.title}`, body: APPROVAL_KIND[a.kind], href: `/admin/ai/approvals?open=${r.id}` });
  return r.id;
}

export class ApprovalError extends Error {}

type Outcome = { status: "done" | "approved" | "failed"; result: string };
type Executor = (payload: Record<string, unknown>, staff: StaffUser, approvalId: number) => Promise<Outcome>;

/** What "yes" does, per kind. Loaded lazily so this file stays free of the heavier modules. */
const EXECUTORS: Record<string, () => Promise<Executor>> = {
  customer_message: async () => (await import("@/lib/ai/inbox")).executeApprovedMessage,
  booking_confirm: async () => (await import("@/lib/ai/inbox")).executeApprovedBooking,
  quotation_final: async () => async (p, staff) => {
    const { finalise } = await import("@/lib/quotation/server");
    try {
      const number = await finalise(Number(p.quotationId), staff, true);
      return { status: "done", result: `Quotation ${number} is finalised. Send it from Quotation Management (PDF, email or WhatsApp).` };
    } catch (e) {
      return { status: "failed", result: `Could not be finalised: ${(e as Error).message} Open the draft, correct it, then approve again.` };
    }
  },
  price_change: async () => async (p) => {
    const product = await db.product.findUnique({ where: { id: Number(p.productId) }, include: { variants: true } });
    if (!product) return { status: "failed", result: "The product no longer exists." };
    if (product.pricePaise !== (p.oldPricePaise ?? null)) return { status: "failed", result: "The price was changed by someone else since this was proposed. Nothing was changed." };
    const price = Number(p.newPricePaise);
    if (!Number.isInteger(price) || price <= 0) return { status: "failed", result: "The proposed price is not valid." };
    // Same rule as the product form (lowest price over the product and its options). A sale price stays as it is.
    const display = lowestPrice({ pricePaise: price, salePricePaise: product.salePricePaise, priceType: product.priceType }, product.variants);
    await db.product.update({ where: { id: product.id }, data: { pricePaise: price, displayPricePaise: display } });
    return { status: "done", result: `Price of ${product.name} is now ${formatINR(price)}.` };
  },
  discount: async () => async (p) => ({ status: "approved", result: `Approved: ${p.percent}% for ${p.customer}. Apply it on the quotation or as a coupon; it was not applied automatically.` }),
  refund: async () => async () => ({ status: "approved", result: "Approved. Pay the refund from the Razorpay dashboard, then record it on the order in Admin > Orders." }),
  payment: async () => async () => ({ status: "approved", result: "Approved. Carry out the payment action yourself; the system makes no payments." }),
  marketing_post: async () => async () => ({ status: "approved", result: "Approved. No social media account is connected, so publish the text yourself." }),
  bulk_campaign: async () => async (p) => ({
    status: "approved",
    result: p.channel === "whatsapp" ? "Approved. Bulk WhatsApp messages need a Meta-approved template; send it from WhatsApp Manager. Nothing was sent." : "Approved. Nothing was sent automatically; send it from your email service.",
  }),
};

/** The owner's decision. Carried out at once on approval. Two people deciding at the same time can't both win. */
export async function decide(id: number, staff: StaffUser, approve: boolean, note = "") {
  const claimed = await db.approvalRequest.updateMany({
    where: { id, status: "pending" },
    data: { status: approve ? "approved" : "rejected", decidedById: staff.id, decidedAt: new Date(), decisionNote: note.slice(0, 500) },
  });
  if (!claimed.count) throw new ApprovalError("This request was already decided or has expired.");
  const r = (await db.approvalRequest.findUnique({ where: { id } }))!;
  if (r.expiresAt && r.expiresAt < new Date()) {
    await db.approvalRequest.update({ where: { id }, data: { status: "expired", result: "It expired before the decision." } });
    throw new ApprovalError("This request expired.");
  }
  if (!approve) {
    if (r.kind === "customer_message") await (await import("@/lib/ai/inbox")).rejectDraft(JSON.parse(r.payload));
    return { status: "rejected", result: "" };
  }
  let outcome: Outcome;
  try {
    outcome = await (await EXECUTORS[r.kind]())(JSON.parse(r.payload), staff, id);
  } catch (e) {
    console.error(`Approval ${id} failed:`, e);
    outcome = { status: "failed", result: `Failed: ${(e as Error).message}`.slice(0, 500) };
  }
  await db.approvalRequest.update({ where: { id }, data: { status: outcome.status, result: outcome.result } });
  return outcome;
}

export async function expireOld(now = new Date()) {
  return (await db.approvalRequest.updateMany({ where: { status: "pending", expiresAt: { lt: now } }, data: { status: "expired", result: "Not decided in time." } })).count;
}
