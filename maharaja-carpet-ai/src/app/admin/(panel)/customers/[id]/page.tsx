import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { formatYmd } from "@/lib/booking-dates";
import { OrderStatusBadge, dateIN, dateTimeIN } from "@/components/orders/OrderBits";
import { BOOKING_STATUS_LABEL } from "@/lib/booking-labels";
import { QUOTE_STATUS_LABEL } from "@/lib/quote-labels";
import { CustomerAccess } from "@/components/admin/CustomerAccess";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("customers.view");
  const id = Number((await params).id) || 0;
  const u = await db.user.findFirst({ where: { id, kind: "customer" }, include: { addresses: { orderBy: [{ isDefault: "desc" }, { id: "asc" }] }, _count: { select: { wishlist: true } } } });
  if (!u) notFound();
  // Orders, bookings and quotations only show to people who may open them.
  const [orders, bookings, quotes] = await Promise.all([
    can(staff, "orders.view") ? db.order.findMany({ where: { userId: id }, orderBy: { placedAt: "desc" }, take: 50 }) : null,
    can(staff, "bookings.view") ? db.booking.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }) : null,
    can(staff, "quotes.view") ? db.quoteRequest.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }) : null,
  ]);
  const paid = (orders ?? []).filter((o) => o.paymentStatus === "paid" && !o.isTest);

  return (
    <div>
      <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Customers</Link>
      <h1 className="mt-3 text-4xl">{u.name}{!u.isActive && <span className="ml-3 align-middle font-sans text-sm font-semibold text-red-800">Disabled</span>}</h1>
      <p className="mt-1 text-stone">
        <a href={`mailto:${u.email}`} className="underline">{u.email}</a>{u.phone && <> · <a href={`tel:${u.phone}`} className="underline">{u.phone}</a></>} · joined {dateIN(u.createdAt)} · last sign-in {u.lastLoginAt ? dateTimeIN(u.lastLoginAt) : "never"}
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          {orders && (
            <section className="panel p-6" aria-labelledby="o-title">
              <h2 id="o-title" className="text-2xl">Orders ({orders.length})</h2>
              <p className="text-sm text-stone">Paid, without tests: {formatINR(paid.reduce((s, o) => s + o.totalPaise, 0))}</p>
              <ul className="mt-3 divide-y divide-ivory-deep text-sm">
                {orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <span><Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest underline">{o.number}</Link> <span className="text-stone">{dateIN(o.placedAt)}{o.isTest && " · test"}</span></span>
                    <span className="flex items-center gap-3">{formatINR(o.totalPaise)} <OrderStatusBadge status={o.status} /></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {bookings && (
            <section className="panel p-6" aria-labelledby="b-title">
              <h2 id="b-title" className="text-2xl">Bookings ({bookings.length})</h2>
              <ul className="mt-3 divide-y divide-ivory-deep text-sm">
                {bookings.map((b) => (
                  <li key={b.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <span><Link href={`/admin/bookings/${b.id}`} className="font-semibold text-forest underline">{b.number}</Link> {b.serviceName}</span>
                    <span className="text-stone">{formatYmd(b.date)} · {BOOKING_STATUS_LABEL[b.status] ?? b.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {quotes && (
            <section className="panel p-6" aria-labelledby="q-title">
              <h2 id="q-title" className="text-2xl">Quote requests ({quotes.length})</h2>
              <ul className="mt-3 divide-y divide-ivory-deep text-sm">
                {quotes.map((r) => (
                  <li key={r.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <Link href={`/admin/quotes/${r.id}`} className="font-semibold text-forest underline">{r.number}</Link>
                    <span className="text-stone">{dateIN(r.createdAt)} · {QUOTE_STATUS_LABEL[r.status] ?? r.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="space-y-6">
          <section className="panel p-6" aria-labelledby="a-title">
            <h2 id="a-title" className="font-sans text-base font-semibold text-forest-deep">Saved addresses</h2>
            {u.addresses.length === 0 && <p className="mt-2 text-sm text-stone">None.</p>}
            <ul className="mt-2 space-y-3 text-sm">
              {u.addresses.map((a) => <li key={a.id}>{a.label && <strong className="block">{a.label}</strong>}{[a.fullName, a.line1, a.line2, a.landmark, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(", ")}{a.gstin && <span className="block text-xs text-stone">GSTIN {a.gstin}</span>}</li>)}
            </ul>
          </section>
          {can(staff, "customers.edit") && (
            <section className="panel p-6" aria-labelledby="x-title">
              <h2 id="x-title" className="font-sans text-base font-semibold text-forest-deep">Access</h2>
              <p className="mb-3 mt-1 text-xs text-stone">Disabling stops sign-in. Their orders and history are kept.</p>
              <CustomerAccess id={u.id} active={u.isActive} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
