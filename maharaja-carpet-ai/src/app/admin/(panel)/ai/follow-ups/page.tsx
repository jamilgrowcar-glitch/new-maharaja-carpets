import type { Metadata } from "next";
import Link from "next/link";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { followUpDoneAction } from "@/actions/ai";
import { Empty, PageHead, Tabs, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Follow-ups" };

type Props = { searchParams: Promise<{ show?: string; mine?: string }> };

export default async function FollowUpsPage({ searchParams }: Props) {
  const staff = await requireStaff("leads.view");
  const sp = await searchParams;
  const show = sp.show === "week" || sp.show === "done" ? sp.show : "due";
  const now = new Date();
  const week = new Date(Date.now() + 7 * 86400_000);
  const rows = await db.followUp.findMany({
    where: {
      ...(show === "done" ? { status: { in: ["done", "skipped"] } } : { status: "open", dueAt: { lte: show === "due" ? now : week } }),
      ...(sp.mine ? { assignedToId: staff.id } : {}),
    },
    orderBy: { dueAt: show === "done" ? "desc" : "asc" },
    take: 200,
    include: { lead: { select: { id: true, name: true, phone: true, interest: true } }, assignedTo: { select: { name: true } } },
  });
  const mayEdit = can(staff, "leads.edit");
  const href = (k: string) => `/admin/ai/follow-ups?${new URLSearchParams({ show: k, ...(sp.mine ? { mine: "1" } : {}) })}`;

  return (
    <div>
      <PageHead title="Follow-ups" intro="Calls and messages planned for leads. The daily automation adds one for every lead nobody has contacted for a few days." />
      <Tabs label="Show" current={show} href={href} tabs={[["due", "Due now"], ["week", "Next 7 days"], ["done", "Done"]]} />
      <p className="mt-3 text-sm"><Link href={sp.mine ? `/admin/ai/follow-ups?show=${show}` : `/admin/ai/follow-ups?show=${show}&mine=1`} className="text-forest underline underline-offset-4">{sp.mine ? "Show everyone's" : "Show only mine"}</Link></p>
      <ul className="mt-4 space-y-3">
        {rows.length === 0 && <li><Empty>Nothing to follow up.</Empty></li>}
        {rows.map((f) => (
          <li key={f.id} className="panel flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
            <div className="min-w-0">
              <p><Link href={`/admin/ai/leads/${f.lead.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{f.lead.name}</Link>{f.lead.phone && <> · <a href={`tel:+${f.lead.phone}`} className="underline underline-offset-4">+{f.lead.phone}</a></>}</p>
              <p className={f.status === "open" && f.dueAt < now ? "font-semibold text-red-900" : "text-stone"}>{when(f.dueAt)} · {f.channel}{f.assignedTo ? ` · ${f.assignedTo.name}` : ""}</p>
              {f.lead.interest && <p className="text-stone">Interested in: {f.lead.interest}</p>}
              {f.note && <p>{f.note}</p>}
              {f.outcome && <p>Outcome: {f.outcome}</p>}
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
    </div>
  );
}
