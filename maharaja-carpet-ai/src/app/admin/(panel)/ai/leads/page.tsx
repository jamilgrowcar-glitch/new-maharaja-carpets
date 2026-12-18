import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/ai/leads";
import { stackLabels } from "@/lib/stack-table";
import { importEnquiriesAction, newLeadAction, qualifyLeadsAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { PageHead, Pill, Tabs, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Leads" };

type Props = { searchParams: Promise<{ status?: string; source?: string; q?: string; mine?: string; page?: string }> };
const PER_PAGE = 40;

export default async function LeadsPage({ searchParams }: Props) {
  const staff = await requireStaff("leads.view");
  const sp = await searchParams;
  const status = sp.status && (sp.status === "all" || sp.status === "open" || sp.status in LEAD_STATUS) ? sp.status : "open";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.LeadWhereInput = {
    ...(status === "open" ? { status: { notIn: ["won", "lost"] } } : status !== "all" ? { status } : {}),
    ...(sp.source && LEAD_SOURCE[sp.source] ? { source: sp.source } : {}),
    ...(sp.mine ? { assignedToId: staff.id } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q.replace(/\D/g, "") || q } }, { email: { contains: q.toLowerCase() } }, { city: { contains: q, mode: "insensitive" as const } }, { interest: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.lead.findMany({ where, orderBy: [{ updatedAt: "desc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { assignedTo: { select: { name: true } }, followUps: { where: { status: "open" }, orderBy: { dueAt: "asc" }, take: 1, select: { dueAt: true } } } }),
    db.lead.count({ where }),
    db.lead.groupBy({ by: ["status"], _count: true }),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const href = (o: Record<string, string | undefined>) => `/admin/ai/leads?${new URLSearchParams(Object.entries({ status, source: sp.source, q: q || undefined, mine: sp.mine, ...o }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  const mayEdit = can(staff, "leads.edit");
  const pages = Math.ceil(total / PER_PAGE);

  return (
    <div>
      <PageHead title="Leads" intro="Everyone who enquired: website quote requests and bookings are added by themselves, WhatsApp chats too. Add phone and walk-in enquiries by hand." />
      <Tabs label="Filter by stage" current={status} href={(k) => href({ status: k, page: undefined })} tabs={[["open", "Open"], ...Object.entries(LEAD_STATUS).map(([k, l]) => [k, l, n(k)] as [string, string, number]), ["all", "All"]]} />
      <form className="mt-4 flex flex-wrap items-end gap-3" action="/admin/ai/leads">
        <input type="hidden" name="status" value={status} />
        <div>
          <label htmlFor="lf-q" className="field-label">Search</label>
          <input id="lf-q" name="q" defaultValue={q} placeholder="Name, phone, email, city, interest" className="input w-64" />
        </div>
        <div>
          <label htmlFor="lf-source" className="field-label">Came from</label>
          <select id="lf-source" name="source" defaultValue={sp.source ?? ""} className="input">
            <option value="">Anywhere</option>
            {Object.entries(LEAD_SOURCE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <label className="flex h-11 items-center gap-2 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={Boolean(sp.mine)} className="size-4 accent-forest" /> Assigned to me</label>
        <button type="submit" className="btn btn-outline btn-sm h-11">Filter</button>
      </form>

      <div className="mt-6 stack-wrap overflow-x-auto rounded-card border border-ivory-deep bg-white">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Came from", "Interest", "Stage", "Score", "Next follow-up", "Assigned to")}>
          <thead className="bg-ivory text-xs uppercase tracking-wide text-stone">
            <tr><th className="p-3">Lead</th><th className="p-3">Came from</th><th className="p-3">Interest</th><th className="p-3">Stage</th><th className="p-3">Score</th><th className="p-3">Next follow-up</th><th className="p-3">Assigned to</th></tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-stone">No leads match.</td></tr>}
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="p-3"><Link href={`/admin/ai/leads/${l.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{l.name}</Link><div className="text-xs text-stone">{[l.phone && `+${l.phone}`, l.city].filter(Boolean).join(" · ")}</div></td>
                <td className="p-3">{LEAD_SOURCE[l.source] ?? l.source}</td>
                <td className="p-3 [overflow-wrap:anywhere]">{l.interest || "—"}</td>
                <td className="p-3"><Pill tone={toneOf(l.status)}>{LEAD_STATUS[l.status as keyof typeof LEAD_STATUS] ?? l.status}</Pill></td>
                <td className="p-3 tabular-nums">{l.score ?? "—"}</td>
                <td className="p-3">{l.followUps[0] ? <span className={l.followUps[0].dueAt < new Date() ? "font-semibold text-red-900" : ""}>{when(l.followUps[0].dueAt)}</span> : "—"}</td>
                <td className="p-3">{l.assignedTo?.name ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex gap-2 text-sm">
          {page > 1 && <Link href={href({ page: String(page - 1) })} className="btn btn-outline btn-sm">Previous</Link>}
          <span className="self-center text-stone">Page {page} of {pages}</span>
          {page < pages && <Link href={href({ page: String(page + 1) })} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}

      {mayEdit && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="panel p-5" aria-labelledby="add-lead">
            <h2 id="add-lead" className="text-xl">Add an enquiry</h2>
            <p className="text-sm text-stone">If the phone or email matches an open lead, the details are added to it instead.</p>
            <ActionForm action={newLeadAction} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label htmlFor="nl-name" className="field-label">Name</label><input id="nl-name" name="name" required maxLength={200} className="input w-full" /></div>
              <div><label htmlFor="nl-phone" className="field-label">Phone</label><input id="nl-phone" name="phone" type="tel" inputMode="tel" maxLength={40} className="input w-full" /></div>
              <div><label htmlFor="nl-email" className="field-label">Email</label><input id="nl-email" name="email" type="email" maxLength={200} className="input w-full" /></div>
              <div><label htmlFor="nl-city" className="field-label">City</label><input id="nl-city" name="city" maxLength={100} className="input w-full" /></div>
              <div>
                <label htmlFor="nl-source" className="field-label">Came from</label>
                <select id="nl-source" name="source" defaultValue="phone" className="input w-full">
                  {Object.entries(LEAD_SOURCE).filter(([k]) => !k.startsWith("website") && !["whatsapp", "test"].includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2"><label htmlFor="nl-interest" className="field-label">Interested in</label><input id="nl-interest" name="interest" maxLength={300} placeholder="e.g. office carpet tiles, 2,000 sq ft" className="input w-full" /></div>
              <div className="sm:col-span-2"><button type="submit" className="btn btn-primary btn-sm">Add lead</button></div>
            </ActionForm>
          </section>
          <div className="space-y-6">
          <section className="panel p-5" aria-labelledby="import">
            <h2 id="import" className="text-xl">Bring in earlier enquiries</h2>
            <p className="text-sm text-stone">Open website quote requests and upcoming bookings from before this CRM existed become leads, with their own dates. Safe to press twice.</p>
            <ActionForm action={importEnquiriesAction} className="mt-4 space-y-3"><button type="submit" className="btn btn-outline btn-sm">Bring them in</button></ActionForm>
          </section>
          {can(staff, "ai.assistant") && (
            <section className="panel p-5" aria-labelledby="qualify">
              <h2 id="qualify" className="text-xl">Score open leads with AI</h2>
              <p className="text-sm text-stone">The lead assistant reads each open lead and its chats, gives it a score from 0 to 100 and a short reason. It changes nothing else.</p>
              <ActionForm action={qualifyLeadsAction} className="mt-4 space-y-3"><button type="submit" className="btn btn-outline btn-sm">Score open leads</button></ActionForm>
            </section>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
