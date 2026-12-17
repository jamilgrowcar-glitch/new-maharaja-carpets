import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Activity log" };

const PAGE_SIZE = 50;
type Props = { searchParams: Promise<{ page?: string; user?: string; type?: string; q?: string }> };

/** Read-only record of every admin action: who did what, and when. */
export default async function ActivityLog({ searchParams }: Props) {
  await requireStaff("activity.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const userId = Number(sp.user) || 0;
  const type = (sp.type ?? "").slice(0, 40);
  const where = { ...(userId ? { userId } : {}), ...(type ? { entityType: type } : {}), ...(q ? { summary: { contains: q, mode: "insensitive" as const } } : {}) };
  const href = (n: number) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ user: userId || "", type, q, page: n > 1 ? n : "" })) if (v) s.set(k, String(v));
    return `/admin/activity?${s}`;
  };
  const [staff, types, total, rows] = await Promise.all([
    db.user.findMany({ where: { kind: "staff" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.activityLog.groupBy({ by: ["entityType"], orderBy: { entityType: "asc" } }),
    db.activityLog.count({ where }),
    db.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <h1 className="text-4xl">Activity log</h1>
      <p className="mt-1 text-stone">Every sign-in and change made in the admin dashboard. Entries cannot be edited.</p>
      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div><label htmlFor="user" className="field-label">Who</label><select id="user" name="user" defaultValue={userId || ""} className="input"><option value="">Everyone</option>{staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
        <div><label htmlFor="type" className="field-label">About</label><select id="type" name="type" defaultValue={type} className="input"><option value="">Everything</option>{types.map((t) => <option key={t.entityType} value={t.entityType}>{t.entityType}</option>)}</select></div>
        <div className="min-w-48 flex-1"><label htmlFor="q" className="field-label">Contains</label><input id="q" name="q" defaultValue={q} className="input" /></div>
        <button type="submit" className="btn btn-outline btn-sm">Filter</button>
      </form>
      <div className="panel mt-6 stack-wrap overflow-x-auto">
        <table className="stack-table stack-pairs w-full text-left text-sm" style={stackLabels("", "Who", "What", "IP address")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Who</th>
              <th scope="col" className="px-4 py-3">What</th>
              <th scope="col" className="px-4 py-3">IP address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-2.5 text-stone">{dateTimeIN(r.createdAt)}</td>
                <td className="px-4 py-2.5">{r.user?.name ?? "System"}</td>
                <td className="px-4 py-2.5">{r.summary}</td>
                <td className="px-4 py-2.5 text-stone">{r.ipAddress}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-stone">Nothing matches.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={href(page - 1)} className="btn btn-outline btn-sm">Newer</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={href(page + 1)} className="btn btn-outline btn-sm">Older</Link>}
        </nav>
      )}
    </div>
  );
}
