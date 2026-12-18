import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveComplaintAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { Empty, PageHead, Pill, Tabs, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Complaints" };

type Props = { searchParams: Promise<{ status?: string; q?: string }> };
const STATUS: Record<string, string> = { open: "Open", in_progress: "Being handled", resolved: "Resolved", closed: "Closed" };
const SEVERITY: Record<string, string> = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" };
const CHANNEL: Record<string, string> = { phone: "Phone", whatsapp: "WhatsApp", email: "Email", website: "Website", in_person: "In person" };

export default async function ComplaintsPage({ searchParams }: Props) {
  await requireStaff("complaints.edit");
  const sp = await searchParams;
  const status = sp.status && (sp.status in STATUS || sp.status === "all") ? sp.status : "active";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const where: Prisma.ComplaintWhereInput = {
    ...(status === "active" ? { status: { in: ["open", "in_progress"] } } : status !== "all" ? { status } : {}),
    ...(q ? { OR: [{ number: { contains: q.toUpperCase() } }, { customerName: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { subject: { contains: q, mode: "insensitive" as const } }, { reference: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [rows, team] = await Promise.all([
    db.complaint.findMany({ where, orderBy: [{ createdAt: "desc" }], take: 100, include: { assignedTo: { select: { name: true } } } }),
    db.user.findMany({ where: { kind: "staff", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div>
      <PageHead title="Complaints" intro="Every complaint gets a number and stays here until it is resolved. Chats that mention a complaint or refund are handed to staff automatically." />
      <Tabs label="Filter" current={status} href={(k) => `/admin/ai/complaints?${new URLSearchParams({ status: k, ...(q ? { q } : {}) })}`} tabs={[["active", "Open and being handled"], ...Object.entries(STATUS).map(([k, l]) => [k, l] as [string, string]), ["all", "All"]]} />
      <form action="/admin/ai/complaints" className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="status" value={status} />
        <div><label htmlFor="cf-q" className="field-label">Search</label><input id="cf-q" name="q" defaultValue={q} placeholder="CMP number, name, phone, order" className="input w-64" /></div>
        <button type="submit" className="btn btn-outline btn-sm h-11">Search</button>
      </form>

      <ul className="mt-6 space-y-4">
        {rows.length === 0 && <li><Empty>No complaints here.</Empty></li>}
        {rows.map((c) => (
          <li key={c.id} className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-stone">{c.number} · {CHANNEL[c.channel] ?? c.channel} · {when(c.createdAt)}{c.reference ? ` · about ${c.reference}` : ""}</p>
                <h2 className="mt-1 text-lg [overflow-wrap:anywhere]">{c.subject}</h2>
                <p className="text-sm">{c.customerName}{c.phone && <> · <a href={`tel:${c.phone}`} className="underline underline-offset-4">{c.phone}</a></>}{c.email && <> · {c.email}</>}</p>
              </div>
              <div className="flex gap-2"><Pill tone={toneOf(c.severity)}>{SEVERITY[c.severity] ?? c.severity}</Pill><Pill tone={toneOf(c.status)}>{STATUS[c.status] ?? c.status}</Pill></div>
            </div>
            {c.description && <p className="mt-2 whitespace-pre-wrap text-sm">{c.description}</p>}
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-forest">Update</summary>
              <ActionForm action={saveComplaintAction} className="mt-3 grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="id" value={c.id} />
                <div><label htmlFor={`cs-${c.id}`} className="field-label">Status</label><select id={`cs-${c.id}`} name="status" defaultValue={c.status} className="input w-full">{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <div><label htmlFor={`cv-${c.id}`} className="field-label">Severity</label><select id={`cv-${c.id}`} name="severity" defaultValue={c.severity} className="input w-full">{Object.entries(SEVERITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <div><label htmlFor={`ca-${c.id}`} className="field-label">Handled by</label><select id={`ca-${c.id}`} name="assignedToId" defaultValue={c.assignedToId ?? ""} className="input w-full"><option value="">Nobody</option>{team.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
                <div className="sm:col-span-3"><label htmlFor={`cr-${c.id}`} className="field-label">What was done</label><textarea id={`cr-${c.id}`} name="resolution" defaultValue={c.resolution} rows={3} maxLength={2000} className="input w-full" /></div>
                <div className="sm:col-span-3"><button type="submit" className="btn btn-primary btn-sm">Save</button></div>
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>

      <section className="panel mt-8 p-5" aria-labelledby="new-c">
        <h2 id="new-c" className="text-xl">Record a complaint</h2>
        <ActionForm action={saveComplaintAction} className="mt-3 grid gap-3 sm:grid-cols-2" resetOnOk>
          <div><label htmlFor="nc-name" className="field-label">Customer name</label><input id="nc-name" name="customerName" required maxLength={200} className="input w-full" /></div>
          <div><label htmlFor="nc-phone" className="field-label">Phone</label><input id="nc-phone" name="phone" type="tel" maxLength={40} className="input w-full" /></div>
          <div><label htmlFor="nc-email" className="field-label">Email</label><input id="nc-email" name="email" type="email" maxLength={200} className="input w-full" /></div>
          <div><label htmlFor="nc-ref" className="field-label">Order, booking or quotation number</label><input id="nc-ref" name="reference" maxLength={60} className="input w-full" /></div>
          <div><label htmlFor="nc-channel" className="field-label">Received by</label><select id="nc-channel" name="channel" className="input w-full">{Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label htmlFor="nc-sev" className="field-label">Severity</label><select id="nc-sev" name="severity" defaultValue="normal" className="input w-full">{Object.entries(SEVERITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="sm:col-span-2"><label htmlFor="nc-subject" className="field-label">What is it about</label><input id="nc-subject" name="subject" required maxLength={200} className="input w-full" /></div>
          <div className="sm:col-span-2"><label htmlFor="nc-desc" className="field-label">Details</label><textarea id="nc-desc" name="description" rows={3} maxLength={4000} className="input w-full" /></div>
          <div className="sm:col-span-2"><button type="submit" className="btn btn-primary btn-sm">Record complaint</button></div>
        </ActionForm>
      </section>
    </div>
  );
}
