import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell } from "@/components/account/AccountShell";
import { CustomerOrderList } from "@/components/orders/OrderBits";
import { CustomerBookingList } from "@/components/booking/BookingBits";
import { istParts } from "@/lib/booking-dates";
import { requireCustomer } from "@/lib/customer-auth";
import { formatAddressLines } from "@/lib/address";
import { db } from "@/lib/db";
import { FOR_SALE } from "@/lib/for-sale";

export const metadata: Metadata = { title: "My Account", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const me = await requireCustomer("/account");
  const sp = await searchParams;
  const [orders, address, wishCount, bookings] = await Promise.all([
    db.order.findMany({ where: { userId: me.id }, orderBy: { placedAt: "desc" }, take: 5, include: { _count: { select: { items: true } } } }),
    db.address.findFirst({ where: { userId: me.id, isDefault: true } }),
    db.wishlistItem.count({ where: { userId: me.id, product: FOR_SALE } }),
    db.booking.findMany({
      where: { userId: me.id, status: { in: ["requested", "confirmed", "in_progress"] }, date: { gte: istParts(new Date()).ymd } },
      orderBy: [{ date: "asc" }, { slotStartMinutes: "asc" }],
      take: 3,
      select: { number: true, serviceName: true, date: true, slotLabel: true, status: true },
    }),
  ]);

  return (
    <AccountShell title="My account" current="/account">
      {sp.password === "reset" && <p role="status" className="mb-6 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Your password has been changed and you are signed in.</p>}
      <h2 className="text-3xl">Hello, {me.name.split(" ")[0]}</h2>
      <p className="mt-1 text-stone">{me.email}{me.phone ? ` · ${me.phone}` : ""}</p>

      {bookings.length > 0 && (
        <section aria-labelledby="bk-title" className="mt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h3 id="bk-title" className="font-sans text-lg font-semibold text-forest-deep">Upcoming bookings</h3>
            <Link href="/account/bookings" className="text-sm font-semibold text-forest hover:underline underline-offset-4">All bookings</Link>
          </div>
          <div className="mt-3"><CustomerBookingList bookings={bookings} /></div>
        </section>
      )}

      <section aria-labelledby="recent-title" className="mt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h3 id="recent-title" className="font-sans text-lg font-semibold text-forest-deep">Recent orders</h3>
          {orders.length > 0 && <Link href="/account/orders" className="text-sm font-semibold text-forest hover:underline underline-offset-4">All orders</Link>}
        </div>
        <div className="mt-3"><CustomerOrderList orders={orders} /></div>
      </section>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="panel p-5" aria-labelledby="addr-title">
          <h3 id="addr-title" className="font-sans text-lg font-semibold text-forest-deep">Default address</h3>
          {address ? (
            <address className="mt-2 not-italic text-sm leading-relaxed">
              {address.fullName}<br />
              {formatAddressLines(address).map((l) => <span key={l}>{l}<br /></span>)}
              {address.phone}
            </address>
          ) : (
            <p className="mt-2 text-sm text-stone">No saved address yet.</p>
          )}
          <Link href="/account/addresses" className="mt-3 inline-block text-sm font-semibold text-forest hover:underline underline-offset-4">Manage addresses</Link>
        </section>
        <section className="panel p-5" aria-labelledby="wish-title">
          <h3 id="wish-title" className="font-sans text-lg font-semibold text-forest-deep">Wishlist</h3>
          <p className="mt-2 text-sm text-stone">{wishCount === 0 ? "Nothing saved yet." : `${wishCount} saved ${wishCount === 1 ? "product" : "products"}.`}</p>
          <Link href="/wishlist" className="mt-3 inline-block text-sm font-semibold text-forest hover:underline underline-offset-4">View wishlist</Link>
        </section>
      </div>
    </AccountShell>
  );
}
