import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { deleteSlotAction, removeBlackoutAction } from "@/actions/admin-bookings";
import { BlackoutForm, RulesForm, SlotForm } from "@/components/admin/BookingSettingsForms";
import { formatYmd, istParts, parseDays } from "@/lib/booking-dates";

export const metadata: Metadata = { title: "Booking slots" };

export default async function BookingSlotsPage() {
  await requireStaff("bookings.edit");
  const today = istParts(new Date()).ymd;
  const [slots, blackouts, settings, usedBy] = await Promise.all([
    db.bookingSlot.findMany({ orderBy: [{ startMinutes: "asc" }] }),
    db.bookingBlackout.findMany({ where: { date: { gte: today } }, orderBy: { date: "asc" } }),
    getSiteSettings(),
    db.booking.groupBy({ by: ["slotId"], _count: true }),
  ]);
  const used = new Map(usedBy.map((u) => [u.slotId, u._count]));

  return (
    <div>
      <Link href="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Bookings</Link>
      <h1 className="mt-3 text-4xl">Time slots and days</h1>
      <p className="mt-2 max-w-2xl text-stone">
        Customers choose a date and one of these slots. “Jobs per day” is how many bookings each slot can take on one day; when it is reached the slot shows as fully booked.
      </p>

      <section className="panel mt-8 p-6" aria-labelledby="slots-title">
        <h2 id="slots-title" className="text-2xl">Slots</h2>
        <ul className="mt-4 divide-y divide-ivory-deep">
          {slots.map((s) => (
            <li key={s.id} className="py-5 first:pt-0">
              <SlotForm slot={s} />
              <form action={deleteSlotAction} className="mt-2">
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className="text-xs text-red-800 hover:underline">
                  {used.get(s.id) ? `Remove (it has ${used.get(s.id)} bookings, so it is switched off instead)` : "Remove slot"}
                </button>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-6 rounded-md bg-ivory p-4">
          <h3 className="font-sans text-base font-semibold text-forest-deep">Add a slot</h3>
          <div className="mt-3"><SlotForm /></div>
        </div>
      </section>

      <section className="panel mt-8 p-6" aria-labelledby="rules-title">
        <h2 id="rules-title" className="text-2xl">Days and notice</h2>
        <div className="mt-4">
          <RulesForm days={parseDays(settings.bookingDays)} noticeHours={settings.bookingNoticeHours} maxDays={settings.bookingMaxDays} />
        </div>
      </section>

      <section className="panel mt-8 p-6" aria-labelledby="bo-title">
        <h2 id="bo-title" className="text-2xl">Closed days</h2>
        <p className="mt-1 text-sm text-stone">Holidays or days the team is unavailable. Existing bookings on a closed day are not cancelled automatically.</p>
        <div className="mt-4"><BlackoutForm min={today} /></div>
        {blackouts.length > 0 && (
          <ul className="mt-5 divide-y divide-ivory-deep text-sm">
            {blackouts.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span><strong>{formatYmd(b.date, { long: true })}</strong>{b.reason && <span className="text-stone">: {b.reason}</span>}</span>
                <form action={removeBlackoutAction}>
                  <input type="hidden" name="id" value={b.id} />
                  <button type="submit" className="text-sm text-forest hover:underline">Re-open</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
