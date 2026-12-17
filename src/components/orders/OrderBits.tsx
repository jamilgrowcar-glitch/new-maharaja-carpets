import Link from "next/link";
import { formatINR } from "@/lib/money";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/order-labels";

const tone: Record<string, string> = {
  pending_payment: "bg-gold/20 text-gold-ink",
  confirmed: "bg-forest/10 text-forest-deep",
  processing: "bg-forest/10 text-forest-deep",
  shipped: "bg-forest text-white",
  delivered: "bg-forest-deep text-white",
  cancelled: "bg-red-100 text-red-900",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold ${tone[status] ?? "bg-ivory-deep"}`}>{ORDER_STATUS_LABEL[status] ?? status}</span>;
}

export function PaymentBadge({ status }: { status: string }) {
  const cls = status === "paid" ? "bg-forest/10 text-forest-deep" : status === "refunded" ? "bg-ivory-deep text-charcoal" : status === "failed" ? "bg-red-100 text-red-900" : "bg-ivory-deep text-stone";
  return <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{PAYMENT_STATUS_LABEL[status] ?? status}</span>;
}

export const dateIN = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
export const dateTimeIN = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

type Row = { number: string; accessToken: string; placedAt: Date; status: string; paymentStatus: string; totalPaise: number; isTest: boolean; _count: { items: number } };

/** Orders table for the customer's account pages. */
export function CustomerOrderList({ orders }: { orders: Row[] }) {
  if (orders.length === 0) return <p className="text-stone">You have not placed any orders yet. <Link href="/shop" className="font-semibold text-forest underline underline-offset-4">Browse products</Link></p>;
  return (
    <ul className="divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white">
      {orders.map((o) => (
        <li key={o.number}>
          <Link href={`/order/${o.number}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 hover:bg-ivory">
            <span className="font-semibold text-forest-deep">{o.number}</span>
            <span className="text-sm text-stone">{dateIN(o.placedAt)}</span>
            <span className="text-sm">{o._count.items} {o._count.items === 1 ? "item" : "items"}</span>
            <span className="flex gap-2"><OrderStatusBadge status={o.status} />{o.isTest && <span className="rounded-pill bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-900">Test</span>}</span>
            <span className="ml-auto font-semibold">{formatINR(o.totalPaise)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
