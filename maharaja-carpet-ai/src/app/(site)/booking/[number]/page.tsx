import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, CheckCircle2, MapPin } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { BookingStatusBadge } from "@/components/booking/BookingBits";
import { CustomerBookingActions } from "@/components/booking/CustomerBookingActions";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { availability, canViewBooking } from "@/lib/bookings";
import { formatYmd, slotStart } from "@/lib/booking-dates";
import { parseAnswers } from "@/lib/booking-questions";
import { VISIT_TYPE_LABEL } from "@/lib/booking-labels";
import { MAX_BOOKING_PHOTOS } from "@/lib/booking-photos";

export const metadata: Metadata = { title: "Your booking", robots: { index: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string; new?: string }> };

export default async function BookingPage({ params, searchParams }: Props) {
  const [{ number }, sp] = await Promise.all([params, searchParams]);
  const [b, customer] = await Promise.all([
    db.booking.findUnique({ where: { number }, include: { photos: { orderBy: { createdAt: "asc" } }, history: { orderBy: { createdAt: "asc" } } } }),
    getCurrentCustomer(),
  ]);
  if (!b || !canViewBooking(b, { customerId: customer?.id, token: sp.t })) notFound();

  const answers = parseAnswers(b.details);
  const changeable = ["requested", "confirmed"].includes(b.status) && slotStart(b.date, b.slotStartMinutes).getTime() > Date.now();
  const days = changeable ? await availability() : [];
  const customerPhotos = b.photos.filter((p) => p.uploadedBy === "customer").length;
  const photoSrc = (id: number) => `/booking/${b.number}/photo/${id}?t=${b.accessToken}`;
  const own = customer && b.userId === customer.id;

  return (
    <>
      <PageHeader
        title={`Booking ${b.number}`}
        crumbs={own ? [{ label: "My account", href: "/account" }, { label: "Bookings", href: "/account/bookings" }, { label: b.number }] : [{ label: `Booking ${b.number}` }]}
      />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {sp.new && b.status === "requested" && (
            <div role="status" className="flex gap-3 rounded-card border border-forest/30 bg-forest/5 p-5">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold text-forest-deep">Thank you, we have received your booking request.</p>
                <p className="mt-1 text-sm">
                  We will call you on {b.phone} to confirm the time{b.visitType === "service" ? " and the price" : ""}.{" "}
                  {own ? "You can find this booking in your account." : "Keep this page's link to check or change your booking."}
                </p>
              </div>
            </div>
          )}

          <section className="panel p-6" aria-labelledby="when-title">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="when-title" className="text-2xl">{b.serviceName}</h2>
              <BookingStatusBadge status={b.status} />
            </div>
            <p className="mt-1 text-sm text-stone">{b.categoryName} · {VISIT_TYPE_LABEL[b.visitType]}</p>
            <p className="mt-4 flex items-center gap-2 text-lg font-semibold text-forest-deep">
              <CalendarCheck className="size-5" aria-hidden="true" /> {formatYmd(b.date, { long: true })}, {b.slotLabel}
            </p>
            {b.status === "requested" && <p className="mt-1 text-sm text-stone">Requested time. It is confirmed when our team calls you.</p>}
            {b.status === "cancelled" && b.cancelReason && <p className="mt-2 text-sm">Reason: {b.cancelReason}</p>}
            <ul className="mt-5 space-y-2 border-t border-ivory-deep pt-4 text-sm">
              {b.history.filter((h) => !h.note.startsWith("[staff]")).map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>{h.note}</span>
                </li>
              ))}
            </ul>
          </section>

          {changeable && <CustomerBookingActions ids={{ number: b.number, token: b.accessToken }} days={days} photoRoom={MAX_BOOKING_PHOTOS - customerPhotos} wasConfirmed={b.status === "confirmed"} />}

          {answers.length > 0 || b.customerNote ? (
            <section className="panel p-6" aria-labelledby="det-title">
              <h2 id="det-title" className="font-sans text-base font-semibold text-forest-deep">About the job</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
                {answers.map((a) => (
                  <div key={a.label} className="contents">
                    <dt className="text-stone">{a.label}</dt>
                    <dd>{a.value}</dd>
                  </div>
                ))}
                {b.customerNote && (
                  <div className="contents">
                    <dt className="text-stone">Your note</dt>
                    <dd className="whitespace-pre-line">{b.customerNote}</dd>
                  </div>
                )}
              </dl>
            </section>
          ) : null}

          {b.photos.length > 0 && (
            <section className="panel p-6" aria-labelledby="ph-title">
              <h2 id="ph-title" className="font-sans text-base font-semibold text-forest-deep">Photos</h2>
              <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {b.photos.map((p, i) => (
                  <li key={p.id}>
                    <a href={photoSrc(p.id)} target="_blank" rel="noopener" className="block aspect-square overflow-hidden rounded-md bg-ivory">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photoSrc(p.id)} alt={`${p.uploadedBy === "staff" ? "Photo from our team" : "Your photo"} ${i + 1}`} className="size-full object-cover" loading="lazy" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-40 lg:self-start">
          <section className="panel p-6 text-sm" aria-labelledby="addr-title">
            <h2 id="addr-title" className="flex items-center gap-2 font-sans text-base font-semibold text-forest-deep"><MapPin className="size-4" aria-hidden="true" /> Address</h2>
            <address className="mt-2 not-italic leading-relaxed">
              {b.addrLine1}<br />
              {b.addrLine2 && <>{b.addrLine2}<br /></>}
              {b.addrLandmark && <>Near {b.addrLandmark}<br /></>}
              {b.addrCity}, {b.addrState} {b.addrPincode}
            </address>
            <p className="mt-3">{b.customerName} · {b.phone}</p>
            <p className="text-stone">{b.email}</p>
            <p className="mt-3 text-xs text-stone">Booked {dateTimeIN(b.createdAt)}</p>
          </section>
          <section className="panel p-6" aria-labelledby="help-title">
            <h2 id="help-title" className="font-sans text-base font-semibold text-forest-deep">Questions about this booking?</h2>
            <p className="mt-1 text-sm text-stone">Mention booking {b.number}.</p>
            <div className="mt-4"><ContactOptions topic="myBooking" extra={`(Booking ${b.number})`} /></div>
          </section>
          {!own && !customer && (
            <p className="text-sm text-stone">
              Have an account? <Link href={`/account/login?next=/account/bookings`} className="font-semibold text-forest underline">Sign in</Link> to see all your bookings.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
