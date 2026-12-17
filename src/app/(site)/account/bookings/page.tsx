import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell } from "@/components/account/AccountShell";
import { CustomerBookingList } from "@/components/booking/BookingBits";
import { requireCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";
import { istParts } from "@/lib/booking-dates";

export const metadata: Metadata = { title: "My bookings", robots: { index: false } };

export default async function AccountBookings() {
  const me = await requireCustomer("/account/bookings");
  const today = istParts(new Date()).ymd;
  const all = await db.booking.findMany({
    where: { userId: me.id },
    orderBy: [{ date: "desc" }, { slotStartMinutes: "desc" }],
    select: { number: true, serviceName: true, date: true, slotLabel: true, status: true },
  });
  const upcoming = all.filter((b) => b.date >= today && ["requested", "confirmed", "in_progress"].includes(b.status)).reverse();
  const past = all.filter((b) => !upcoming.includes(b));

  return (
    <AccountShell title="Bookings" current="/account/bookings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Upcoming</h2>
        <Link href="/book-a-service" className="btn btn-primary btn-sm">Book a service</Link>
      </div>
      <div className="mt-4">
        {upcoming.length ? <CustomerBookingList bookings={upcoming} /> : <p className="text-stone">No upcoming bookings.</p>}
      </div>
      {past.length > 0 && (
        <>
          <h2 className="mt-10 text-2xl">Past and cancelled</h2>
          <div className="mt-4"><CustomerBookingList bookings={past} /></div>
        </>
      )}
    </AccountShell>
  );
}
