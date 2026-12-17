import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { expireStaleOrders } from "@/lib/orders";
import { ORDER_STATUS_LABEL } from "@/lib/order-labels";
import { OrderStatusBadge, PaymentBadge, dateTimeIN } from "@/components/orders/OrderBits";
import type { Prisma } from "@/generated/prisma/client";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 30;
const FILTERS: Record<string, string> = {
  all: "All orders",
  to_dispatch: "To dispatch (paid, not shipped)",
  pending_payment: ORDER_STATUS_LABEL.pending_payment,
  confirmed: ORDER_STATUS_LABEL.confirmed,
  processing: ORDER_STATUS_LABEL.processing,
  shipped: ORDER_STATUS_LABEL.shipped,
  delivered: ORDER_STATUS_LABEL.delivered,
  cancelled: ORDER_STATUS_LABEL.cancelled,
  refund_due: "Cancelled, refund due",
};

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function AdminOrders({ searchParams }: Props) {
  await requireStaff("orders.view");
  await expireStaleOrders();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const filter = sp.status && sp.status in FILTERS ? sp.status : "all";
  const showTest = sp.test !== "hide";
  const page = Math.max(1, Number(sp.page) || 1);

  const and: Prisma.OrderWhereInput[] = [];
  if (q) and.push({ OR: [{ number: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q, mode: "insensitive" as const } }, { customerName: { contains: q, mode: "insensitive" as const } }] });
  if (filter === "to_dispatch") and.push({ paymentStatus: "paid", status: { in: ["confirmed", "processing"] } });
  else if (filter === "refund_due") and.push({ status: "cancelled", paymentStatus: "paid" });
  else if (filter !== "all") and.push({ status: filter });
  if (!showTest) and.push({ isTest: false });
  const where: Prisma.OrderWhereInput = { AND: and };

  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, number: true, customerName: true, email: true, totalPaise: true, status: true, paymentStatus: true, placedAt: true, isTest: true, shipCity: true, _count: { select: { items: true } } },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (filter !== "all") s.set("status", filter);
    if (!showTest) s.set("test", "hide");
    if (p > 1) s.set("page", String(p));
    const str = s.toString();
    return str ? `?${str}` : "";
  };

  return (
    <div>
      <h1 className="text-4xl">Orders</h1>
      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Order number, name, email or phone" className="input" />
        </div>
        <div>
          <label htmlFor="status" className="field-label">Show</label>
          <select id="status" name="status" defaultValue={filter} className="input">
            {Object.entries(FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <label className="flex h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="test" value="hide" defaultChecked={!showTest} className="size-4 accent-forest" /> Hide test orders
        </label>
        <button type="submit" className="btn btn-outline btn-sm">Apply</button>
        {(q || filter !== "all" || !showTest) && <Link href="/admin/orders" className="text-sm font-semibold text-forest underline-offset-4 hover:underline">Clear</Link>}
      </form>

      <p className="mt-6 text-sm text-stone">{total} {total === 1 ? "order" : "orders"}</p>
      <div className="panel mt-2 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Placed", "Customer", "Total", "Status", "Payment")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Order</th>
              <th scope="col" className="px-4 py-3">Placed</th>
              <th scope="col" className="px-4 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Total</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Payment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest-deep hover:underline">{o.number}</Link>
                  <p className="text-xs text-stone">{o._count.items} {o._count.items === 1 ? "item" : "items"}{o.isTest && " · Test"}</p>
                </td>
                <td className="px-4 py-3 text-stone">{dateTimeIN(o.placedAt)}</td>
                <td className="px-4 py-3">{o.customerName}<p className="text-xs text-stone">{o.shipCity}</p></td>
                <td className="px-4 py-3 font-semibold">{formatINR(o.totalPaise)}</td>
                <td className="px-4 py-3"><OrderStatusBadge status={o.status} /></td>
                <td className="px-4 py-3"><PaymentBadge status={o.paymentStatus} /></td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-stone">No orders found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={`/admin/orders${qs(page - 1)}`} className="btn btn-outline btn-sm">Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={`/admin/orders${qs(page + 1)}`} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}
    </div>
  );
}
