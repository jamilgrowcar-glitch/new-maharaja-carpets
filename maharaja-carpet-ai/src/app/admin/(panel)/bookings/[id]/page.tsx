import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ExternalLink, Phone } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BookingStatusBadge } from "@/components/booking/BookingBits";
import { dateTimeIN } from "@/components/orders/OrderBits";
import {
  BookingAssignForm, BookingCancelForm, BookingNoteForm, BookingRescheduleForm, BookingStaffPhotosForm, BookingStatusButtons,
} from "@/components/admin/BookingActions";
import { BOOKING_NEXT, VISIT_TYPE_LABEL } from "@/lib/booking-labels";
import { formatYmd } from "@/lib/booking-dates";
import { parseAnswers } from "@/lib/booking-questions";
import { bookingLink } from "@/lib/bookings";
import { telHref } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Booking" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminBookingPage({ params }: Props) {
  const staff = await requireStaff();
  const { id } = await params;
  const b = await db.booking.findUnique({
    where: { id: Number(id) || 0 },
    include: { photos: { orderBy: { createdAt: "asc" } }, history: { orderBy: { createdAt: "asc" } }, assignedTo: { select: { name: true } }, user: { select: { id: true, name: true } } },
  });
  if (!b) notFound();
  const full = can(staff, "bookings.edit");
  const viewAll = can(staff, "bookings.view");
  const mine = can(staff, "bookings.assigned") && b.assignedToId === staff.id;
  if (!viewAll && !mine) redirect("/admin?denied=1");
  const canAct = full || mine;

  const [slots, team, people] = await Promise.all([
    full ? db.bookingSlot.findMany({ orderBy: { startMinutes: "asc" }, select: { id: true, label: true, isActive: true } }) : [],
    full
      ? db.user.findMany({ where: { kind: "staff", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, roles: { select: { role: { select: { name: true } } } } } })
      : [],
    db.user.findMany({ where: { id: { in: [...new Set(b.history.map((h) => h.byUserId).filter((x): x is number => x != null))] } }, select: { id: true, name: true } }),
  ]);
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const answers = parseAnswers(b.details);
  const next = (BOOKING_NEXT[b.status] ?? []).filter((s) => full || s !== "confirmed");
  const photoSrc = (pid: number) => `/booking/${b.number}/photo/${pid}`;
  const mapQuery = encodeURIComponent([b.addrLine1, b.addrLine2, b.addrCity, b.addrState, b.addrPincode].filter(Boolean).join(", "));

  return (
    <div>
      <Link href="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Bookings</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{b.number}</h1>
        <BookingStatusBadge status={b.status} />
      </div>
      <p className="mt-1 text-stone">{b.serviceName} · {VISIT_TYPE_LABEL[b.visitType]}</p>
      <p className="mt-3 text-xl font-semibold text-forest-deep">{formatYmd(b.date, { long: true })}, {b.slotLabel}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {canAct && next.length > 0 && (
            <section className="panel p-6" aria-labelledby="st-title">
              <h2 id="st-title" className="text-2xl">Update status</h2>
              <div className="mt-4"><BookingStatusButtons bookingId={b.id} next={next} /></div>
              {b.status === "requested" && <p className="mt-3 text-xs text-stone">Call the customer to agree the time{b.visitType === "service" ? " and price" : ""} before confirming. Confirming emails the customer if email is set up.</p>}
            </section>
          )}

          <section className="panel p-6" aria-labelledby="job-title">
            <h2 id="job-title" className="text-2xl">About the job</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
              <dt className="text-stone">Service</dt><dd>{b.serviceName} <span className="text-stone">({b.categoryName})</span></dd>
              {answers.map((a) => (
                <div key={a.label} className="contents"><dt className="text-stone">{a.label}</dt><dd>{a.value}</dd></div>
              ))}
              {b.customerNote && <><dt className="text-stone">Customer note</dt><dd className="whitespace-pre-line">{b.customerNote}</dd></>}
            </dl>
          </section>

          <section className="panel p-6" aria-labelledby="ph-title">
            <h2 id="ph-title" className="text-2xl">Photos</h2>
            {b.photos.length === 0 ? (
              <p className="mt-2 text-sm text-stone">No photos.</p>
            ) : (
              <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {b.photos.map((p, i) => (
                  <li key={p.id}>
                    <a href={photoSrc(p.id)} target="_blank" rel="noopener" className="block aspect-square overflow-hidden rounded-md bg-ivory">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photoSrc(p.id)} alt={`${p.uploadedBy === "staff" ? "Team" : "Customer"} photo ${i + 1}`} className="size-full object-cover" loading="lazy" />
                    </a>
                    <p className="mt-1 text-xs text-stone">{p.uploadedBy === "staff" ? "Team" : "Customer"}</p>
                  </li>
                ))}
              </ul>
            )}
            {canAct && b.status !== "cancelled" && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-forest">Add before/after or site photos</summary>
                <div className="mt-3"><BookingStaffPhotosForm bookingId={b.id} /></div>
              </details>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="hist-title">
            <h2 id="hist-title" className="text-2xl">History</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {b.history.map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>
                    {h.note.startsWith("[staff]") ? <span className="text-stone">{h.note.slice(7).trim()} <em>(staff only)</em></span> : h.note}
                    {h.byUserId && <span className="text-stone">: {nameOf.get(h.byUserId) ?? "staff"}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {full && ["requested", "confirmed"].includes(b.status) && (
            <section className="panel p-6" aria-labelledby="mv-title">
              <h2 id="mv-title" className="text-2xl">Move to another date or time</h2>
              <div className="mt-4"><BookingRescheduleForm bookingId={b.id} slots={slots} defaultDate={b.date} /></div>
            </section>
          )}

          {full && ["requested", "confirmed", "in_progress"].includes(b.status) && (
            <section className="panel border-red-200 p-6" aria-labelledby="cx-title">
              <h2 id="cx-title" className="text-2xl">Cancel booking</h2>
              <div className="mt-4"><BookingCancelForm bookingId={b.id} /></div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="panel p-6 text-sm" aria-labelledby="cust-title">
            <h2 id="cust-title" className="font-sans text-base font-semibold text-forest-deep">Customer</h2>
            <p className="mt-2 font-semibold">{b.customerName}</p>
            <p><a href={telHref(b.phone)} className="inline-flex items-center gap-1 text-forest underline"><Phone className="size-3.5" aria-hidden="true" /> {b.phone}</a></p>
            <p className="break-all text-stone">{b.email}</p>
            <p className="mt-1 text-xs text-stone">{b.user ? "Has an account" : "Booked as a guest"}</p>
            <address className="mt-3 not-italic leading-relaxed">
              {b.addrLine1}<br />
              {b.addrLine2 && <>{b.addrLine2}<br /></>}
              {b.addrLandmark && <>Near {b.addrLandmark}<br /></>}
              {b.addrCity}, {b.addrState} {b.addrPincode}
            </address>
            <a href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-forest underline">
              Open in Maps <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
            <p className="mt-3 text-xs text-stone">Booked {dateTimeIN(b.createdAt)}</p>
            {full && (
              <p className="mt-2 text-xs">
                <Link href={bookingLink(b)} target="_blank" className="text-forest underline">Customer’s view of this booking</Link>
              </p>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="as-title">
            <h2 id="as-title" className="font-sans text-base font-semibold text-forest-deep">Assigned to</h2>
            {full ? (
              <div className="mt-3">
                <BookingAssignForm bookingId={b.id} current={b.assignedToId} staff={team.map((t) => ({ id: t.id, name: t.name, roles: t.roles.map((r) => r.role.name).join(", ") }))} />
              </div>
            ) : (
              <p className="mt-2 text-sm">{b.assignedTo?.name ?? "Not assigned"}</p>
            )}
          </section>

          {canAct && (
            <section className="panel p-6" aria-labelledby="note-title">
              <h2 id="note-title" className="font-sans text-base font-semibold text-forest-deep">Team note</h2>
              <div className="mt-3"><BookingNoteForm bookingId={b.id} note={b.adminNote} /></div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
