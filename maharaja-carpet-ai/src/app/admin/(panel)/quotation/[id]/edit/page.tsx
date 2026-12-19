import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { can, requireStaff } from "@/lib/auth";
import { BASE, linesOf } from "@/lib/quotation/labels";
import { pickList } from "@/lib/quotation/master";
import { editorFrom, getQuotationSettings, loadQuotation } from "@/lib/quotation/server";
import { Notice, QuoteHead } from "@/components/quotation/Bits";
import { QuotationEditor } from "@/components/quotation/Editor";

export const metadata: Metadata = { title: "Edit quotation" };

const NEW: Record<string, string> = { saved: "Draft saved. You can keep working on it here.", duplicate: "This is a copy with its own number, today's date and a new validity date. The original is unchanged.", revise: "This is the new revision. The earlier version stays in the history and is replaced only when you finalise this one." };

export default async function EditQuotation({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const staff = await requireStaff("quotations.edit");
  const q = await loadQuotation(Number((await params).id) || 0);
  if (!q) notFound();
  // Only drafts can be edited.
  if (q.status !== "draft") redirect(`${BASE}/${q.id}`);
  const [s, catalog, sp] = await Promise.all([getQuotationSettings(), pickList(), searchParams]);
  const mustAsk = s.requireApproval && !can(staff, "quotations.approve");
  return (
    <div>
      <QuoteHead title={`Edit ${q.number}`} actions={<Link href={`${BASE}/${q.id}`} className="btn btn-outline btn-sm">Open quotation page</Link>}>Draft for {q.customerName}</QuoteHead>
      {sp.new && NEW[sp.new] && <Notice>{NEW[sp.new]}</Notice>}
      {q.approval === "returned" && <Notice tone="warn"><strong>Sent back by the manager:</strong> {q.approvalNote}</Notice>}
      {q.approval === "requested" && <Notice tone="warn">This draft is waiting for approval. If you change it, approval has to be asked for again.</Notice>}
      {q.approval === "approved" && <Notice>Approved. If you change it, it needs approval again.</Notice>}
      <div className="mt-6">
        <QuotationEditor key={q.id} initial={editorFrom(q)} catalog={catalog} subjects={linesOf(s.subjects)} sellerState={s.state} saved={{ id: q.id, number: q.number, stamp: q.updatedAt.getTime() }} validityDays={s.validityDays} mustAsk={mustAsk && q.approval !== "approved"} />
      </div>
    </div>
  );
}