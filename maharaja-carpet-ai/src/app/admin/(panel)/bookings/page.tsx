import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BookingStatusBadge } from "@/components/booking/BookingBits";
import { BOOKING_STATUS_LABEL } from "@/lib/booking-labels";
import { addDays, formatYmd, istParts, isYmd } from "@/lib/booking-dates";
import type { Prisma } from "@/generated/prisma/client";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Bookings" };

const PAGE_SIZE = 40;
const WHEN: Record<string, string> = { upcoming: "Today and later", today: "Today", past: "Past", all: "All dates" };
const DIVISIONS: Record<string, string> = { all: "All services", flooring: "Flooring, blinds and carpets", interiors: "Installation and interiors", furniture: "Furniture", cleaning: "Cleaning" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function AdminBookings({ searchParams }: Props) {
  const staff = await requireStaff();
  const all = can(staff, "bookings.view");
  if (!all && !can(staff, "bookings.assigned")) redirect("/admin?denied=1");
  const sp = await searchParams;
  const today = istParts(new Date()).ymd;

  const q = (sp.q ?? "").trim().slice(0, 100);
  const status = sp.status && sp.status in BOOKING_STATUS_LABEL ? sp.status : "open";
  const date = isYmd(sp.date ?? "") ? sp.date! : "";
  const when = date ? "all" : sp.when && sp.when in WHEN ? sp.when : "upcoming";
  const division = sp.division && sp.division in DIVISIONS ? sp.division : "all";
  const mine = !all || sp.mine === "1";
  const page = Math.max(1, Number(sp.page) || 1);

  const and: Prisma.BookingWhereInput[] = [];
  if (q) and.push({ OR: [{ number: { contains: q, mode: "insensitive" as const } }, { customerName: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }, { addrPincode: { contains: q, mode: "insensitive" as const } }] });
  if (status === "open") and.push({ status: { in: ["requested", "confirmed", "in_progress"] } });
  else and.push({ status });
  if (date) and.push({ date });
  else if (when === "upcoming") and.push({ date: { gte: today } });
  else if (when === "today") and.push({ date: today });
  else if (when === "past") and.push({ date: { lt: today } });
  if (division !== "all") and.push({ division: division === "interiors" ? { in: ["interiors", "installation"] } : division });
  if (mine) and.push({ assignedToId: staff.id });
  const where: Prisma.BookingWhereInput = { AND: and };
  const past = when === "past";

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const [total, bookings, slots, usage] = await Promise.all([
    db.booking.count({ where }),
    db.booking.findMany({
      where,
      orderBy: past ? [{ date: "desc" }, { slotStartMinutes: "desc" }] : [{ date: "asc" }, { slotStartMinutes: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, number: true, serviceName: true, visitType: true, date: true, slotLabel: true, status: true, customerName: true, addrCity: true, addrPincode: true, assignedTo: { select: { name: true } }, _count: { select: { photos: true } } },
    }),
    all ? db.bookingSlot.findMany({ where: { isActive: true }, orderBy: [{ startMinutes: "asc" }] }) : Promise.resolve([]),
    all ? db.bookingSlotUsage.findMany({ where: { date: { in: week } } }) : Promise.resolve([]),
  ]);
  const used = new Map(usage.map((u) => [`${u.date}:${u.slotId}`, u.used]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (over: Record<string, string | number | undefined>) => {
    const s = new URLSearchParams();
    const v = { q, status: status === "open" ? "" : status, when: when === "upcoming" || date ? "" : when, date, division: division === "all" ? "" : division, mine: all && mine ? "1" : "", ...over };
    for (const [k, val] of Object.entries(v)) if (val && !(k === "page" && Number(val) === 1)) s.set(k, String(val));
    const str = s.toString();
    return `/admin/bookings${str ? `?${str}` : ""}`;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{all ? "Bookings" : "My jobs"}</h1>
        {can(staff, "bookings.edit") && (
          <Link href="/admin/bookings/slots" className="btn btn-outline btn-sm"><Settings2 className="size-4" aria-hidden="true" /> Time slots and days</Link>
        )}
      </div>

      {all && slots.length > 0 && (
        <section className="panel mt-6 overflow-x-auto p-4" aria-labelledby="sched-title">
          <h2 id="sched-title" className="px-2 font-sans text-base font-semibold text-forest-deep">Next 7 days: places booked</h2>
          <table className="mt-2 w-full min-w-[560px] text-center text-sm">
            <thead>
              <tr className="text-xs text-stone">
                <th scope="col" className="px-2 py-2 text-left font-normal">Slot</th>
                {week.map((d) => (
                  <th key={d} scope="col" className="px-1 py-2 font-normal">
                    <Link href={qs({ date: d, when: "", page: 1 })} className={`hover:text-forest hover:underline ${d === date ? "font-semibold text-forest" : ""}`}>{formatYmd(d, { year: false })}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s.id} className="border-t border-ivory-deep">
                  <th scope="row" className="whitespace-nowrap px-2 py-2 text-left font-normal">{s.label}</th>
                  {week.map((d) => {
                    const n = used.get(`${d}:${s.id}`) ?? 0;
                    const cls = n >= s.capacity ? "bg-forest text-white" : n > 0 ? "bg-forest/10 text-forest-deep" : "text-stone";
                    return (
                      <td key={d} className="px-1 py-1">
                        <span className={`inline-block min-w-12 rounded px-2 py-1 ${cls}`} title={`${n} of ${s.capacity} places booked`}>
                          {n}/{s.capacity}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 px-2 text-xs text-stone">Click a date to list its bookings. Dark green means the slot is full.</p>
        </section>
      )}

      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Booking number, name, phone, email or PIN" className="input" />
        </div>
        <div>
          <label htmlFor="status" className="field-label">Status</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="open">Open (not finished)</option>
            {Object.entries(BOOKING_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {date ? (
          <div>
            <span className="field-label">Date</span>
            <p className="flex h-11 items-center gap-2 text-sm">
              {formatYmd(date, { year: true })} <Link href={qs({ date: "", page: 1 })} className="font-semibold text-forest underline">Any date</Link>
            </p>
            <input type="hidden" name="date" value={date} />
          </div>
        ) : (
          <div>
            <label htmlFor="when" className="field-label">When</label>
            <select id="when" name="when" defaultValue={when} className="input">
              {Object.entries(WHEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="division" className="field-label">Service type</label>
          <select id="division" name="division" defaultValue={division} className="input">
            {Object.entries(DIVISIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {all && (
          <label className="flex h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="mine" value="1" defaultChecked={mine} className="size-4 accent-forest" /> Assigned to me
          </label>
        )}
        <button type="submit" className="btn btn-outline btn-sm">Apply</button>
        {(q || status !== "open" || when !== "upcoming" || date || division !== "all" || (all && mine)) && (
          <Link href="/admin/bookings" className="text-sm font-semibold text-forest underline-offset-4 hover:underline">Clear</Link>
        )}
      </form>

      <p className="mt-6 text-sm text-stone">{total} {total === 1 ? "booking" : "bookings"}</p>
      <div className="panel mt-2 stack-wrap overflow-x-auto">
        <table className="stack-table stack-last-wide w-full text-left text-sm" style={stackLabels("", "When", "Service", "Customer", "Assigned", "Status")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Booking</th>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Service</th>
              <th scope="col" className="px-4 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Assigned</th>
              <th scope="col" className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {bookings.map((b) => (
              <tr key={b.id} className={b.date === today ? "bg-gold/5" : undefined}>
                <td className="px-4 py-3">
                  <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-forest-deep hover:underline">{b.number}</Link>
                  {b._count.photos > 0 && <p className="text-xs text-stone">{b._count.photos} {b._count.photos === 1 ? "photo" : "photos"}</p>}
                </td>
                <td className="px-4 py-3">
                  {b.date === today ? <strong>Today</strong> : formatYmd(b.date, { year: false })}
                  <p className="text-xs text-stone">{b.slotLabel}</p>
                </td>
                <td className="px-4 py-3">{b.serviceName}{b.visitType === "inspection" && <p className="text-xs text-stone">Site visit for quote</p>}</td>
                <td className="px-4 py-3">{b.customerName}<p className="text-xs text-stone">{b.addrCity} {b.addrPincode}</p></td>
                <td className="px-4 py-3">{b.assignedTo?.name ?? <span className="text-stone">Not assigned</span>}</td>
                <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-stone">No bookings found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={qs({ page: page - 1 })} className="btn btn-outline btn-sm">Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={qs({ page: page + 1 })} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}
    </div>
  );
}
