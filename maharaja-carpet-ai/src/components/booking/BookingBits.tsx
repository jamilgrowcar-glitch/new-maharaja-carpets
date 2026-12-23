import Link from "next/link";
import { BOOKING_STATUS_LABEL } from "@/lib/booking-labels";
import { formatYmd } from "@/lib/booking-dates";

const tone: Record<string, string> = {
  requested: "bg-gold/20 text-gold-ink",
  confirmed: "bg-forest/10 text-forest-deep",
  in_progress: "bg-forest text-white",
  completed: "bg-forest-deep text-white",
  cancelled: "bg-red-100 text-red-900",
};

export function BookingStatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold ${tone[status] ?? "bg-ivory-deep"}`}>{BOOKING_STATUS_LABEL[status] ?? status}</span>;
}

type Row = { number: string; serviceName: string; date: string; slotLabel: string; status: string };

/** Bookings list for the customer's account pages. */
export function CustomerBookingList({ bookings, empty = true }: { bookings: Row[]; empty?: boolean }) {
  if (bookings.length === 0) {
    return empty ? (
      <p className="text-stone">
        No bookings yet. <Link href="/book-a-service" className="font-semibold text-forest underline underline-offset-4">Book a service</Link>
      </p>
    ) : null;
  }
  return (
    <ul className="divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white">
      {bookings.map((b) => (
        <li key={b.number}>
          <Link href={`/booking/${b.number}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 hover:bg-ivory">
            <span className="font-semibold text-forest-deep">{b.number}</span>
            <span className="min-w-0 flex-1 text-sm">{b.serviceName}</span>
            <span className="text-sm text-stone">{formatYmd(b.date)}, {b.slotLabel}</span>
            <BookingStatusBadge status={b.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
