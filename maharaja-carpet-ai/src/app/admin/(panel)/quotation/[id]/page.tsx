import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePenLine, Stamp } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { mailConfigured } from "@/lib/mail";
import { formatINR } from "@/lib/money";
import { missingForFinal, parseCharges } from "@/lib/quotation/editor";
import { BASE, dmy, fileNameOf, statusOf } from "@/lib/quotation/labels";
import { companyOf, getQuotationSettings, loadQuotation, today } from "@/lib/quotation/server";
import { Notice, QuoteHead, StatusBadge } from "@/components/quotation/Bits";
import { ActionButton, ApprovalForm, CopyIcon, EmailForm, OutcomeForm, PdfPanel, ReviseIcon, TemplateFrom } from "@/components/quotation/DocActions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireStaff("quotations.view");
  const q = await db.salesQuotation.findUnique({ where: { id: Number((await params).id) || 0 }, select: { number: true } });
  return { title: q ? `Quotation ${q.number}` : "Quotation" };
}

const EVENT: Record<string, string> = { created: "Draft created", changed: "Changed", finalised: "Finalised", "approval-asked": "Approval asked", approved: "Approved", returned: "Sent back", sent: "Marked as sent", emailed: "Emailed", whatsapp: "WhatsApp", accepted: "Accepted by the customer", rejected: "Rejected by the customer", reopened: "Answer withdrawn, waiting again", revision: "Revision", replaced: "Replaced" };
const DONE: Record<string, string> = { final: "Quotation finalised. You can now download, print or send it.", approval: "Sent to the manager for approval." };

function Box({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return <section id={id} className="panel scroll-mt-20 p-5"><h2 className="text-xl">{title}</h2><div className="mt-3 text-sm">{children}</div></section>;
}

export default async function QuotationPage({ params, searchParams }: Props) {
  const staff = await requireStaff("quotations.view");
  const q = await loadQuotation(Number((await params).id) || 0);
  if (!q) notFound();
  const [sp, settings, events, family, company] = await Promise.all([
    searchParams, getQuotationSettings(), db.salesQuotationEvent.findMany({ where: { quotationId: q.id }, orderBy: { id: "desc" } }),
    db.salesQuotation.findMany({ where: { baseNumber: q.baseNumber }, orderBy: { revision: "asc" }, select: { id: true, number: true, status: true, supersededAt: true, validUntil: true, totalPaise: true, previousId: true } }), companyOf(q),
  ]);
  const now = today();
  const status = statusOf(q, now);
  const draft = q.status === "draft";
  const [edit, approve] = [can(staff, "quotations.edit"), can(staff, "quotations.approve")];
  const missing = draft ? missingForFinal({ items: q.items, charges: parseCharges(q.charges) }) : [];
  const next = family.find((f) => f.previousId === q.id);
  const mayFinalise = !settings.requireApproval || approve || q.approval === "approved";
  const when = (d: Date) => d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const text = `Dear ${q.contactPerson || q.customerName},\n\nPlease find our quotation ${q.number} dated ${dmy(q.date)}${q.subject ? `: ${q.subject.replace(/^Quotation for /i, "")}` : ""}.\nTotal: ${formatINR(q.totalPaise)} including GST. Valid until ${dmy(q.validUntil)}.\n\nThanking you,\n${company.companyName}${company.phone ? `\n${company.phone}` : ""}`;

  return (
    <div>
      <QuoteHead
        title={q.number}
        actions={edit && (
          <>
            {draft && <Link href={`${BASE}/${q.id}/edit`} className="btn btn-outline btn-sm"><FilePenLine className="size-4" aria-hidden="true" /> Edit draft</Link>}
            {draft && !missing.length && (mayFinalise ? <ActionButton action="finalise" id={q.id} className="btn btn-primary btn-sm" confirm="Finalise this quotation? After that it can no longer be edited. Changes are made in a revision, and the original is kept."><Stamp className="size-4" aria-hidden="true" /> Finalise</ActionButton> : q.approval !== "requested" && <ActionButton action="ask" id={q.id} className="btn btn-primary btn-sm">Ask for approval</ActionButton>)}
            {!draft && !next && <ActionButton action="revise" id={q.id}><ReviseIcon /> Create revision</ActionButton>}
            <ActionButton action="duplicate" id={q.id}><CopyIcon /> Duplicate</ActionButton>
          </>
        )}
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><StatusBadge status={status} /> <span>{q.customerName}</span> <strong className="text-charcoal">{formatINR(q.totalPaise)}</strong></span>
      </QuoteHead>
      {sp.done && DONE[sp.done] && <Notice>{DONE[sp.done]}</Notice>}
      {next && <Notice tone="warn">{q.supersededAt ? "Replaced by" : "A revision is being prepared:"} <Link href={`${BASE}/${next.id}`} className="font-semibold underline underline-offset-4">{next.number}</Link></Notice>}
      {missing.length > 0 && <Notice tone="warn"><strong>Before it can be finalised:</strong><ul className="list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></Notice>}
      {draft && q.approval === "returned" && <Notice tone="warn"><strong>Sent back by the manager:</strong> {q.approvalNote}</Notice>}
      {draft && q.approval === "requested" && !approve && <Notice tone="warn">Waiting for a manager&rsquo;s approval.</Notice>}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <PdfPanel id={q.id} number={q.number} filename={fileNameOf(q.number)} draft={draft} phone={q.phone} text={text} />
        <div className="space-y-6">
          {draft && q.approval === "requested" && approve && <Box title="Approve this quotation?"><ApprovalForm id={q.id} /></Box>}
          {!draft && !q.supersededAt && edit && (
            <Box title="What did the customer say?">
              {q.responseNote && <p className="mb-3"><span className="text-stone">Note:</span> {q.responseNote}</p>}
              <OutcomeForm key={q.status} id={q.id} status={q.status} />
            </Box>
          )}
          <Box title="Customer">
            <p className="font-semibold">{q.contactId ? <Link href={`${BASE}/customers/${q.contactId}`} className="text-forest underline underline-offset-4">{q.customerName}</Link> : q.customerName}</p>
            {[q.contactPerson, q.phone, q.email, q.gstin && `GSTIN ${q.gstin}`, [q.billAddress, q.billCity, q.billState, q.billPincode].filter(Boolean).join(", ")].filter(Boolean).map((l, i) => <p key={i} className="[overflow-wrap:anywhere]">{l}</p>)}
          </Box>
          {q.internalNote && <Box title="Internal note"><p className="whitespace-pre-line">{q.internalNote}</p></Box>}
          {family.length > 1 && (
            <Box title="Versions">
              <ul className="space-y-2">{family.map((f) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-2">{f.id === q.id ? <strong>{f.number}</strong> : <Link href={`${BASE}/${f.id}`} className="font-semibold text-forest underline underline-offset-4">{f.number}</Link>}<span className="tabular-nums">{formatINR(f.totalPaise)}</span><StatusBadge status={statusOf(f, now)} /></li>)}</ul>
            </Box>
          )}
          <Box title="What happened">
            <ol className="space-y-2">{events.map((e) => <li key={e.id}><span className="font-semibold">{EVENT[e.action] ?? e.action}</span>{e.note && <span className="[overflow-wrap:anywhere]">: {e.note}</span>}<span className="block text-xs text-stone">{when(e.createdAt)}{e.byName && `, ${e.byName}`}</span></li>)}</ol>
          </Box>
        </div>
      </div>

      {!draft && !q.supersededAt && edit && (
        <div className="mt-6 max-w-3xl">
          <Box title="Send by email" id="email"><EmailForm id={q.id} to={q.email} subject={`Quotation ${q.number} from ${company.companyName}`} message={text} ready={mailConfigured()} /></Box>
        </div>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {can(staff, "quotations.master") && <Box title="Use again as a template"><p className="mb-3 text-stone">Keeps the items, prices and terms, without the customer.</p><TemplateFrom id={q.id} /></Box>}
        {draft && edit && <Box title="Delete this draft"><p className="mb-3 text-stone">Only drafts can be deleted. The number is not used again.</p><ActionButton action="delete" id={q.id} confirm={`Delete draft ${q.number}? This can't be undone.`} className="btn btn-danger btn-sm">Delete draft</ActionButton></Box>}
      </div>
    </div>
  );
}