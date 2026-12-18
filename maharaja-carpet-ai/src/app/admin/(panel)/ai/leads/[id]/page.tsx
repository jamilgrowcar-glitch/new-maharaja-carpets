import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/ai/leads";
import { addFollowUpAction, followUpDoneAction, leadUpdateAction, qualifyLeadsAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { PageHead, Pill, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Lead" };

const todayIST = () => new Date(Date.now() + 5.5 * 3600_000 + 86400_000).toISOString().slice(0, 10);

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("leads.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const lead = await db.lead.findUnique({
    where: { id },
    include: {
      followUps: { orderBy: { dueAt: "desc" }, take: 30, include: { assignedTo: { select: { name: true } } } },
      conversations: { orderBy: { lastMessageAt: "desc" }, take: 5, select: { id: true, channel: true, mode: true, lastMessageAt: true } },
      quoteRequest: { select: { id: true, number: true, status: true } },
      booking: { select: { id: true, number: true, status: true } },
      complaints: { select: { id: true, number: true, subject: true, status: true } },
      assignedTo: { select: { name: true } },
    },
  });
  if (!lead) notFound();
  const mayEdit = can(staff, "leads.edit");
  const team = mayEdit ? await db.user.findMany({ where: { kind: "staff", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];

  return (
    <div className="space-y-6">
      <p><Link href="/admin/ai/leads" className="text-sm text-forest underline underline-offset-4">← All leads</Link></p>
      <PageHead title={lead.name} intro={[LEAD_SOURCE[lead.source] ?? lead.source, `added ${when(lead.createdAt)}`].join(" · ")}>
        <Pill tone={toneOf(lead.status)}>{LEAD_STATUS[lead.status as keyof typeof LEAD_STATUS] ?? lead.status}</Pill>
      </PageHead>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="panel p-5 lg:col-span-1" aria-labelledby="contact">
          <h2 id="contact" className="text-xl">Contact</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-stone">Phone</dt><dd>{lead.phone ? <a href={`tel:+${lead.phone}`} className="underline underline-offset-4">+{lead.phone}</a> : "—"}</dd></div>
            <div><dt className="text-stone">Email</dt><dd className="[overflow-wrap:anywhere]">{lead.email ? <a href={`mailto:${lead.email}`} className="underline underline-offset-4">{lead.email}</a> : "—"}</dd></div>
            <div><dt className="text-stone">Language</dt><dd>{{ en: "English", hi: "Hindi", bn: "Bengali" }[lead.language] ?? lead.language}</dd></div>
            <div><dt className="text-stone">AI score</dt><dd>{lead.score ?? "Not scored"}{lead.aiSummary && <p className="mt-1 text-stone">{lead.aiSummary}</p>}</dd></div>
            <div><dt className="text-stone">Last contact</dt><dd>{when(lead.lastContactAt)}</dd></div>
          </dl>
          <h3 className="mt-5 text-base font-semibold">Linked</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {lead.quoteRequest && <li><Link href={`/admin/quotes/${lead.quoteRequest.id}`} className="underline underline-offset-4">Quote request {lead.quoteRequest.number}</Link></li>}
            {lead.booking && <li><Link href={`/admin/bookings/${lead.booking.id}`} className="underline underline-offset-4">Booking {lead.booking.number}</Link></li>}
            {lead.conversations.map((c) => <li key={c.id}><Link href={`/admin/ai/inbox/${c.id}`} className="underline underline-offset-4">{c.channel === "whatsapp" ? "WhatsApp chat" : "Test chat"}, {when(c.lastMessageAt)}</Link></li>)}
            {lead.complaints.map((c) => <li key={c.id}><Link href="/admin/ai/complaints" className="underline underline-offset-4">Complaint {c.number}: {c.subject}</Link></li>)}
            {!lead.quoteRequest && !lead.booking && !lead.conversations.length && !lead.complaints.length && <li className="text-stone">Nothing yet.</li>}
          </ul>
        </section>

        <section className="panel p-5 lg:col-span-2" aria-labelledby="edit">
          <h2 id="edit" className="text-xl">Details</h2>
          {mayEdit ? (
            <ActionForm action={leadUpdateAction} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={lead.id} />
              <div>
                <label htmlFor="ld-status" className="field-label">Stage</label>
                <select id="ld-status" name="status" defaultValue={lead.status} className="input w-full">{Object.entries(LEAD_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              </div>
              <div>
                <label htmlFor="ld-assigned" className="field-label">Assigned to</label>
                <select id="ld-assigned" name="assignedToId" defaultValue={lead.assignedToId ?? ""} className="input w-full"><option value="">Nobody</option>{team.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
              </div>
              <div className="sm:col-span-2"><label htmlFor="ld-interest" className="field-label">Interested in</label><input id="ld-interest" name="interest" defaultValue={lead.interest} maxLength={300} className="input w-full" /></div>
              <div><label htmlFor="ld-city" className="field-label">City</label><input id="ld-city" name="city" defaultValue={lead.city} maxLength={100} className="input w-full" /></div>
              <div><label htmlFor="ld-budget" className="field-label">Budget (as they said it)</label><input id="ld-budget" name="budget" defaultValue={lead.budget} maxLength={100} className="input w-full" /></div>
              <div className="sm:col-span-2"><label htmlFor="ld-lost" className="field-label">If lost: why</label><input id="ld-lost" name="lostReason" defaultValue={lead.lostReason} maxLength={300} className="input w-full" /></div>
              <div className="sm:col-span-2"><label htmlFor="ld-notes" className="field-label">Notes</label><textarea id="ld-notes" name="notes" defaultValue={lead.notes} rows={4} maxLength={4000} className="input w-full" /></div>
              <div className="sm:col-span-2"><button type="submit" className="btn btn-primary btn-sm">Save</button></div>
            </ActionForm>
          ) : (
            <dl className="mt-3 space-y-2 text-sm">
              <div><dt className="text-stone">Interested in</dt><dd>{lead.interest || "—"}</dd></div>
              <div><dt className="text-stone">Assigned to</dt><dd>{lead.assignedTo?.name ?? "Nobody"}</dd></div>
              <div><dt className="text-stone">Notes</dt><dd className="whitespace-pre-wrap">{lead.notes || "—"}</dd></div>
            </dl>
          )}
          {mayEdit && can(staff, "ai.assistant") && (
            <ActionForm action={qualifyLeadsAction} className="mt-4 border-t border-ivory-deep pt-4">
              <input type="hidden" name="leadId" value={lead.id} />
              <button type="submit" className="btn btn-outline btn-sm">Score this lead with AI</button>
            </ActionForm>
          )}
        </section>
      </div>

      <section className="panel p-5" aria-labelledby="fu">
        <h2 id="fu" className="text-xl">Follow-ups</h2>
        <ul className="mt-3 divide-y divide-ivory-deep text-sm">
          {lead.followUps.length === 0 && <li className="py-2 text-stone">None planned.</li>}
          {lead.followUps.map((f) => (
            <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p><span className={f.status === "open" && f.dueAt < new Date() ? "font-semibold text-red-900" : "font-semibold"}>{when(f.dueAt)}</span> · {f.channel} {f.assignedTo && <>· {f.assignedTo.name}</>} <Pill tone={toneOf(f.status)}>{f.status}</Pill></p>
                {f.note && <p className="text-stone">{f.note}</p>}
                {f.draft && <p className="mt-1 rounded-md bg-ivory p-2">Draft message: {f.draft}</p>}
                {f.outcome && <p className="mt-1">Outcome: {f.outcome}</p>}
              </div>
              {f.status === "open" && mayEdit && (
                <form action={followUpDoneAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={f.id} />
                  <label className="sr-only" htmlFor={`fo-${f.id}`}>Outcome</label>
                  <input id={`fo-${f.id}`} name="outcome" placeholder="What happened?" maxLength={500} className="input w-48" />
                  <button type="submit" name="intent" value="done" className="btn btn-primary btn-sm">Done</button>
                  <button type="submit" name="intent" value="skip" className="btn btn-outline btn-sm">Skip</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {mayEdit && (
          <ActionForm action={addFollowUpAction} className="mt-4 grid gap-3 border-t border-ivory-deep pt-4 sm:grid-cols-4">
            <input type="hidden" name="leadId" value={lead.id} />
            <div><label htmlFor="fu-date" className="field-label">Date</label><input id="fu-date" name="date" type="date" required defaultValue={todayIST()} className="input w-full" /></div>
            <div><label htmlFor="fu-time" className="field-label">Time</label><input id="fu-time" name="time" type="time" defaultValue="10:00" className="input w-full" /></div>
            <div>
              <label htmlFor="fu-channel" className="field-label">How</label>
              <select id="fu-channel" name="channel" className="input w-full"><option value="call">Call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="visit">Visit</option></select>
            </div>
            <div><label htmlFor="fu-note" className="field-label">Note</label><input id="fu-note" name="note" maxLength={1000} className="input w-full" /></div>
            <div className="sm:col-span-4"><button type="submit" className="btn btn-outline btn-sm">Plan follow-up</button></div>
          </ActionForm>
        )}
      </section>
    </div>
  );
}
