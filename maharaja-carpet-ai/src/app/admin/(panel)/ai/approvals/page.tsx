import type { Metadata } from "next";
import Link from "next/link";
import { can, requireAnyStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { APPROVAL_KIND, APPROVAL_STATUS } from "@/lib/ai/approvals";
import { decideApprovalAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { Empty, PageHead, Pill, Tabs, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Approvals" };

type Props = { searchParams: Promise<{ status?: string; kind?: string }> };

/** Shows what will be done, in plain words, without dumping internal ids. */
function Details({ payload, summary }: { payload: string; summary: string }) {
  let data: Record<string, unknown> = {};
  try { data = JSON.parse(payload); } catch { return null; }
  const text = typeof data.text === "string" ? data.text : typeof data.message === "string" ? data.message : "";
  // The summary already holds short texts; show the full text only when it was cut.
  return text && text !== summary ? <blockquote className="mt-3 whitespace-pre-wrap rounded-md border-l-4 border-gold bg-ivory p-3 text-sm">{text}</blockquote> : null;
}

const LINK: Record<string, (id: string) => string> = {
  Conversation: (id) => `/admin/ai/inbox/${id}`,
  Lead: (id) => `/admin/ai/leads/${id}`,
  SalesQuotation: (id) => `/admin/quotation/${id}`,
  Product: (id) => `/admin/products/${id}`,
};

export default async function ApprovalsPage({ searchParams }: Props) {
  const staff = await requireAnyStaff(["approvals.decide", "ai.dashboard"]);
  const mayDecide = can(staff, "approvals.decide");
  const sp = await searchParams;
  const status = sp.status && (sp.status === "all" || APPROVAL_STATUS[sp.status]) ? sp.status : "pending";
  const kind = sp.kind && APPROVAL_KIND[sp.kind] ? sp.kind : undefined;
  const [rows, counts] = await Promise.all([
    db.approvalRequest.findMany({ where: { ...(status !== "all" ? { status } : {}), ...(kind ? { kind } : {}) }, orderBy: { createdAt: "desc" }, take: 100, include: { decidedBy: { select: { name: true } } } }),
    db.approvalRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const href = (o: { status?: string; kind?: string }) => `/admin/ai/approvals?${new URLSearchParams(Object.entries({ status, kind, ...o }).filter((e): e is [string, string] => Boolean(e[1])))}`;

  return (
    <div>
      <PageHead title="Approvals" intro="Nothing below happens until the owner approves it: final quotations, price changes, discounts, refunds, payments, unconfirmed bookings, bulk campaigns, public posts and sensitive customer messages." />
      <Tabs label="Filter by status" current={status} href={(k) => href({ status: k })} tabs={[["pending", "Waiting", n("pending")], ["done", "Done", n("done")], ["approved", "Approved", n("approved")], ["failed", "Failed", n("failed")], ["rejected", "Rejected", n("rejected")], ["expired", "Expired", n("expired")], ["all", "All"]]} />
      <form action="/admin/ai/approvals" className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="status" value={status} />
        <div>
          <label htmlFor="ap-kind" className="field-label">Type</label>
          <select id="ap-kind" name="kind" defaultValue={kind ?? ""} className="input">
            <option value="">All types</option>
            {Object.entries(APPROVAL_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn btn-outline btn-sm h-11">Filter</button>
      </form>
      {!mayDecide && <p className="mt-4 text-sm text-stone">You can see these requests. Only the owner (Super Admin) can approve or reject them.</p>}

      <ul className="mt-6 space-y-4">
        {rows.length === 0 && <li><Empty>Nothing here.</Empty></li>}
        {rows.map((a) => (
          <li key={a.id} className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-stone">{APPROVAL_KIND[a.kind] ?? a.kind} · #{a.id} · asked {when(a.createdAt)} by {a.requestedBy.startsWith("agent:") ? `the ${a.requestedBy.slice(6).replace(/_/g, " ")} assistant` : "staff"}</p>
                <h2 className="mt-1 text-lg [overflow-wrap:anywhere]">{a.title}</h2>
              </div>
              <Pill tone={toneOf(a.status)}>{APPROVAL_STATUS[a.status] ?? a.status}</Pill>
            </div>
            {a.summary && <p className="mt-2 whitespace-pre-wrap text-sm">{a.summary}</p>}
            <Details payload={a.payload} summary={a.summary} />
            {a.relatedId && LINK[a.relatedType] && <p className="mt-2 text-sm"><Link href={LINK[a.relatedType](a.relatedId)} className="text-forest underline underline-offset-4">Open the {a.relatedType === "SalesQuotation" ? "quotation" : a.relatedType === "Conversation" ? "chat" : a.relatedType.toLowerCase()}</Link></p>}
            {a.status === "pending" && a.expiresAt && <p className="mt-2 text-xs text-stone">Expires {when(a.expiresAt)}.</p>}
            {a.result && <p className="mt-2 text-sm"><span className="font-semibold">Result:</span> {a.result}</p>}
            {a.decidedBy && <p className="mt-1 text-xs text-stone">Decided by {a.decidedBy.name} on {when(a.decidedAt)}{a.decisionNote ? `: “${a.decisionNote}”` : ""}</p>}
            {a.status === "pending" && mayDecide && (
              <ActionForm action={decideApprovalAction} className="mt-4 space-y-3 border-t border-ivory-deep pt-4" resetOnOk confirm={{ approve: "Approve this? It will be carried out now." }}>
                <input type="hidden" name="id" value={a.id} />
                <div>
                  <label htmlFor={`note-${a.id}`} className="field-label">Note (optional)</label>
                  <input id={`note-${a.id}`} name="note" className="input w-full" maxLength={500} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" name="intent" value="approve" className="btn btn-primary btn-sm">Approve</button>
                  <button type="submit" name="intent" value="reject" className="btn btn-outline btn-sm">Reject</button>
                </div>
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
