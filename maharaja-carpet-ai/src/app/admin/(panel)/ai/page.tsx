import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Bot, CheckCircle2 } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { automationSettings, integrationStatus } from "@/lib/ai/settings";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/ai/leads";
import { APPROVAL_KIND } from "@/lib/ai/approvals";
import { Kpi, PageHead, Pill, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "AI Business Centre" };

const DAY = 86400_000;

/** Owner view: what needs a decision, how leads are moving, and what the assistants did. */
export default async function AiDashboardPage() {
  const staff = await requireStaff("ai.dashboard");
  const since = new Date(Date.now() - 30 * DAY);
  const [settings, pending, leadsByStatus, leadsBySource, newLeads, dueFollowUps, openComplaints, waitingChats, runs, recentApprovals] = await Promise.all([
    automationSettings(),
    db.approvalRequest.count({ where: { status: "pending" } }),
    db.lead.groupBy({ by: ["status"], _count: true }),
    db.lead.groupBy({ by: ["source"], where: { createdAt: { gte: since } }, _count: true }),
    db.lead.count({ where: { createdAt: { gte: since } } }),
    db.followUp.count({ where: { status: "open", dueAt: { lte: new Date() } } }),
    db.complaint.count({ where: { status: { in: ["open", "in_progress"] } } }),
    db.conversation.count({ where: { mode: "human", unread: { gt: 0 } } }),
    db.agentRun.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true, _sum: { inputTokens: true, outputTokens: true } }),
    db.approvalRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const integrations = integrationStatus();
  const countOf = (s: string) => leadsByStatus.find((l) => l.status === s)?._count ?? 0;
  const totalLeads = leadsByStatus.reduce((a, l) => a + l._count, 0);
  const won = countOf("won");
  const closed = won + countOf("lost");
  const runOk = runs.find((r) => r.status === "ok")?._count ?? 0;
  const runErr = runs.find((r) => r.status === "error")?._count ?? 0;
  const tokens = runs.reduce((a, r) => a + (r._sum.inputTokens ?? 0) + (r._sum.outputTokens ?? 0), 0);
  const funnel = (Object.keys(LEAD_STATUS) as (keyof typeof LEAD_STATUS)[]).map((s) => ({ key: s, label: LEAD_STATUS[s], n: countOf(s) }));
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.n));
  const sources = leadsBySource.map((s) => ({ key: s.source, label: LEAD_SOURCE[s.source] ?? s.source, n: s._count })).sort((a, b) => b.n - a.n);
  const maxSource = Math.max(1, ...sources.map((s) => s.n));

  return (
    <div className="space-y-8">
      <PageHead title="Owner dashboard" intro="Decisions waiting for you, how enquiries are moving, and what the AI assistants did in the last 30 days.">
        {can(staff, "ai.assistant") && <Link href="/admin/ai/assistant" className="btn btn-primary btn-sm"><Bot className="size-4" aria-hidden="true" /> Ask an assistant</Link>}
      </PageHead>

      {!settings.aiEnabled || !integrations.claude ? (
        <p role="status" className="flex gap-3 rounded-md border border-gold/40 bg-gold/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden="true" />
          <span>
            The AI assistants are <strong>not answering yet</strong>: {!integrations.claude ? "the Claude API key is not set" : "they are switched off"}. Leads, follow-ups, complaints and approvals work without them.
            {can(staff, "automation.manage") && <> <Link href="/admin/ai/automation" className="font-semibold underline underline-offset-4">Open automation settings</Link></>}
          </span>
        </p>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-ok"><CheckCircle2 className="size-4" aria-hidden="true" /> AI assistants are on{settings.whatsappAutoReply ? ", and may answer WhatsApp by themselves" : "; WhatsApp answers wait for approval"}.</p>
      )}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Waiting for your approval" value={pending} href="/admin/ai/approvals" note="Quotations, prices, discounts, messages" />
        <Kpi label="New leads, 30 days" value={newLeads} href="/admin/ai/leads" note={`${totalLeads} leads in total`} />
        <Kpi label="Follow-ups due now" value={dueFollowUps} href="/admin/ai/follow-ups" />
        <Kpi label="Chats waiting for staff" value={waitingChats} href="/admin/ai/inbox?mode=human" note={`${openComplaints} open complaint(s)`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5" aria-labelledby="funnel">
          <h2 id="funnel" className="text-xl">Leads by stage</h2>
          <p className="text-sm text-stone">{closed ? `${Math.round((won / closed) * 100)}% of closed leads were won` : "No lead has been closed yet"}.</p>
          <ol className="mt-4 space-y-3 text-sm">
            {funnel.map((f) => (
              <li key={f.key}>
                <div className="flex justify-between gap-4"><Link href={`/admin/ai/leads?status=${f.key}`} className="hover:underline">{f.label}</Link><span className="tabular-nums">{f.n}</span></div>
                {f.n > 0 && <div className="mt-1 h-2 rounded-r-[4px] bg-forest" style={{ width: `${Math.max(0.6, (f.n / maxFunnel) * 100)}%` }} aria-hidden="true" />}
              </li>
            ))}
          </ol>
        </section>
        <section className="panel p-5" aria-labelledby="sources">
          <h2 id="sources" className="text-xl">Where new leads came from</h2>
          <p className="text-sm text-stone">Last 30 days.</p>
          {sources.length ? (
            <ol className="mt-4 space-y-3 text-sm">
              {sources.map((s) => (
                <li key={s.key}>
                  <div className="flex justify-between gap-4"><span>{s.label}</span><span className="tabular-nums">{s.n}</span></div>
                  <div className="mt-1 h-2 rounded-r-[4px] bg-gold" style={{ width: `${Math.max(0.6, (s.n / maxSource) * 100)}%` }} aria-hidden="true" />
                </li>
              ))}
            </ol>
          ) : <p className="mt-4 text-sm text-stone">No new leads in the last 30 days.</p>}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5" aria-labelledby="waiting">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="waiting" className="text-xl">Latest requests for approval</h2>
            <Link href="/admin/ai/approvals" className="text-sm text-forest underline underline-offset-4">All</Link>
          </div>
          {recentApprovals.length ? (
            <ul className="mt-3 divide-y divide-ivory-deep text-sm">
              {recentApprovals.map((a) => (
                <li key={a.id} className="py-2.5">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-stone">{APPROVAL_KIND[a.kind] ?? a.kind} · {when(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-stone">Nothing is waiting.</p>}
        </section>
        <section className="panel p-5" aria-labelledby="usage">
          <h2 id="usage" className="text-xl">AI use, last 30 days</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-stone">Answers given</dt><dd className="text-2xl font-semibold tabular-nums">{runOk}</dd></div>
            <div><dt className="text-stone">Failed runs</dt><dd className="text-2xl font-semibold tabular-nums">{runErr} {runErr > 0 && <Pill tone={toneOf("error")}>check</Pill>}</dd></div>
            <div className="col-span-2"><dt className="text-stone">Tokens used (input + output)</dt><dd className="text-2xl font-semibold tabular-nums">{tokens.toLocaleString("en-IN")}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-stone">The bill for these tokens comes from Anthropic, not from this website. Check it in the Claude Console.</p>
        </section>
      </div>
    </div>
  );
}
