import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { dateIN } from "@/components/orders/OrderBits";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Customers" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function Customers({ searchParams }: Props) {
  await requireStaff("customers.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const customers = await db.user.findMany({
    where: { kind: "customer", ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q, mode: "insensitive" as const } }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, name: true, email: true, phone: true, createdAt: true, lastLoginAt: true, isActive: true,
      orders: { where: { paymentStatus: "paid", isTest: false }, select: { totalPaise: true } },
      _count: { select: { orders: true } },
    },
  });
  const recent = new Map(
    (await db.order.groupBy({ by: ["userId"], where: { userId: { in: customers.map((c) => c.id) } }, _max: { placedAt: true } })).map((r) => [r.userId, r._max.placedAt]),
  );

  return (
    <div>
      <h1 className="text-4xl">Customers</h1>
      <p className="mt-2 text-stone">People who created a shop account. Guest checkouts appear under Orders only.</p>
      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, email or phone" className="input" />
        </div>
        <button type="submit" className="btn btn-outline btn-sm">Search</button>
      </form>
      <div className="panel mt-4 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Joined", "Orders", "Paid (excl. tests)", "Last order")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Joined</th>
              <th scope="col" className="px-4 py-3">Orders</th>
              <th scope="col" className="px-4 py-3">Paid (excl. tests)</th>
              <th scope="col" className="px-4 py-3">Last order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {customers.map((c) => {
              const last = recent.get(c.id);
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold"><Link href={`/admin/customers/${c.id}`} className="text-forest underline-offset-4 hover:underline">{c.name}</Link>{!c.isActive && <span className="text-xs text-red-800"> · disabled</span>}</p>
                    <p className="text-xs text-stone">{c.email}{c.phone && ` · ${c.phone}`}</p>
                  </td>
                  <td className="px-4 py-3 text-stone">{dateIN(c.createdAt)}</td>
                  <td className="px-4 py-3">
                    {c._count.orders > 0 ? <Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`} className="text-forest underline">{c._count.orders}</Link> : 0}
                  </td>
                  <td className="px-4 py-3">{formatINR(c.orders.reduce((s, o) => s + o.totalPaise, 0))}</td>
                  <td className="px-4 py-3 text-stone">{last ? dateIN(last) : "–"}</td>
                </tr>
              );
            })}
            {customers.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-stone">No customers yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
