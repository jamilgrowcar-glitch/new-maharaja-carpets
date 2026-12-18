import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, FileText, MapPin } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { MeasurementList, pdfHref, QuotationTable, QuoteStatusBadge } from "@/components/quotes/QuoteBits";
import { AddQuoteFiles, RespondToQuotation, WithdrawQuote } from "@/components/quotes/CustomerQuoteActions";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { actionable, canViewQuote, isExpired } from "@/lib/quotes";
import { formatINR } from "@/lib/money";
import { formatYmd } from "@/lib/booking-dates";
import { parseAnswers } from "@/lib/booking-questions";
import { parseMeasurements } from "@/lib/quote-math";
import { PROJECT_TYPES, quoteRef } from "@/lib/quote-labels";
import { MAX_QUOTE_FILES } from "@/lib/quote-files";
import { bookingLink } from "@/lib/bookings";

export const metadata: Metadata = { title: "Your quotation", robots: { index: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string; new?: string }> };

export default async function QuotePage({ params, searchParams }: Props) {
  const [{ number }, sp] = await Promise.all([params, searchParams]);
  const [r, customer] = await Promise.all([
    db.quoteRequest.findUnique({
      where: { number },
      include: {
        files: { orderBy: { createdAt: "asc" } },
        history: { where: { internal: false }, orderBy: { createdAt: "asc" } },
        quotations: { where: { status: { not: "draft" } }, orderBy: { version: "desc" }, include: { items: { orderBy: { sortOrder: "asc" } } } },
        orders: { orderBy: { createdAt: "desc" }, select: { number: true, accessToken: true, status: true, paymentStatus: true, totalPaise: true } },
        bookings: { orderBy: { date: "asc" }, select: { number: true, accessToken: true, date: true, slotLabel: true, status: true, serviceName: true } },
      },
    }),
    getCurrentCustomer(),
  ]);
  if (!r || !canViewQuote(r, { customerId: customer?.id, token: sp.t })) notFound();

  const type = PROJECT_TYPES[r.projectType];
  const token = r.accessToken;
  const ids = { number: r.number, token };
  const open = actionable(r.quotations);
  const latest = r.quotations[0];
  const approved = r.quotations.find((q) => q.status === "approved");
  const shown = approved ?? open ?? latest;
  const expired = latest && isExpired(latest);
  const answers = parseAnswers(r.details);
  const rows = parseMeasurements(r.measurements);
  const own = customer && r.userId === customer.id;
  const canAddFiles = ["new", "reviewing", "quoted", "changes_requested"].includes(r.status);
  const customerFiles = r.files.filter((f) => f.uploadedBy === "customer").length;
  const fileHref = (id: number) => `/quote/${r.number}/file/${id}?t=${token}`;

  return (
    <>
      <PageHeader
        title={`Quotation request ${r.number}`}
        crumbs={own ? [{ label: "My account", href: "/account" }, { label: "Quotations", href: "/account/quotes" }, { label: r.number }] : [{ label: `Quotation ${r.number}` }]}
      />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1fr_21rem]">
        <div className="min-w-0 space-y-6">
          {sp.new && r.status === "new" && (
            <div role="status" className="flex gap-3 rounded-card border border-forest/30 bg-forest/5 p-5">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold text-forest-deep">Thank you, we have received your request.</p>
                <p className="mt-1 text-sm">
                  We will review it{r.siteVisit ? ` and call you on ${r.phone} to arrange a site visit` : ""}, then send your quotation to {r.email}.{" "}
                  {own ? "You can find it in your account." : "Keep this page’s link to see your quotation."}
                </p>
              </div>
            </div>
          )}

          <section className="panel p-6" aria-labelledby="st-title">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="st-title" className="text-2xl">{type?.label ?? "Quotation"}</h2>
              <QuoteStatusBadge status={r.status} />
            </div>
            {r.sourceLabel && <p className="mt-1 text-sm text-stone">{r.sourceLabel}</p>}
            {r.status === "closed" && r.closeReason && <p className="mt-2 text-sm">{r.closeReason}</p>}
            {(r.status === "new" || r.status === "reviewing") && <p className="mt-3 text-sm text-stone">Your quotation is being prepared. We will email you when it is ready.</p>}
            {r.status === "changes_requested" && <p className="mt-3 text-sm text-stone">Thank you for your feedback. We are preparing a revised quotation.</p>}
            {expired && r.status === "quoted" && (
              <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                This quotation expired on {formatYmd(latest.validUntil)}. Please contact us for an updated quotation.
              </p>
            )}
            {(r.orders.length > 0 || r.bookings.length > 0) && (
              <ul className="mt-4 space-y-2 text-sm">
                {r.orders.map((o) => (
                  <li key={o.number} className="flex flex-wrap items-center gap-3 rounded-md bg-ivory p-3">
                    <span>Order <strong>{o.number}</strong>, {formatINR(o.totalPaise)}</span>
                    {o.paymentStatus === "paid" ? (
                      <Link href={`/order/${o.number}?t=${o.accessToken}`} className="font-semibold text-forest underline">View order and invoice</Link>
                    ) : o.status !== "cancelled" ? (
                      <Link href={`/checkout/pay/${o.number}?t=${o.accessToken}`} className="btn btn-gold btn-sm">Pay now</Link>
                    ) : (
                      <span className="text-stone">Cancelled</span>
                    )}
                  </li>
                ))}
                {r.bookings.map((b) => (
                  <li key={b.number} className="flex flex-wrap items-center gap-3 rounded-md bg-ivory p-3">
                    <span>Work scheduled: <strong>{formatYmd(b.date)}, {b.slotLabel}</strong></span>
                    <Link href={bookingLink(b)} className="font-semibold text-forest underline">See booking {b.number}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {shown && (
            <section className="panel p-6" aria-labelledby="q-title">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="q-title" className="text-2xl">Quotation {quoteRef(r.number, shown.version)}</h2>
                  {shown.title && <p className="mt-1 font-semibold">{shown.title}</p>}
                  <p className="mt-1 text-sm text-stone">
                    Sent {shown.sentAt ? dateTimeIN(shown.sentAt) : ""} · valid until {formatYmd(shown.validUntil, { long: true })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <QuoteStatusBadge status={isExpired(shown) ? "expired" : shown.status} quotation />
                  <a href={pdfHref(r.number, shown.version, token)} target="_blank" rel="noopener" className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> PDF</a>
                </div>
              </div>
              {shown.message && <p className="mt-4 whitespace-pre-line text-sm">{shown.message}</p>}
              <div className="mt-5">
                <QuotationTable items={shown.items} totals={shown} />
              </div>
              {shown.terms && (
                <details className="mt-5 rounded-md bg-ivory p-4 text-sm">
                  <summary className="cursor-pointer font-semibold">Terms and conditions</summary>
                  <p className="mt-2 whitespace-pre-line">{shown.terms}</p>
                </details>
              )}
              {shown.status === "approved" && (
                <p className="mt-5 rounded-md bg-forest/5 p-4 text-sm text-forest-deep">
                  <strong>Approved</strong>
                  {shown.approvedVia === "customer" ? ` online by ${shown.acceptedName}` : ""}
                  {shown.respondedAt ? ` on ${dateTimeIN(shown.respondedAt)}` : ""}. {r.status === "approved" ? "We will contact you to schedule the work." : ""}
                </p>
              )}
              {open && open.id === shown.id && r.status === "quoted" && (
                <div className="mt-6 border-t border-ivory-deep pt-5">
                  <h3 className="font-sans text-base font-semibold text-forest-deep">Your answer</h3>
                  <div className="mt-3">
                    <RespondToQuotation ids={ids} quotationId={open.id} totalLabel={formatINR(open.totalPaise)} defaultName={r.customerName} />
                  </div>
                </div>
              )}
            </section>
          )}

          {r.quotations.length > 1 && (
            <section className="panel p-6" aria-labelledby="v-title">
              <h2 id="v-title" className="font-sans text-base font-semibold text-forest-deep">All versions</h2>
              <ul className="mt-3 divide-y divide-ivory-deep text-sm">
                {r.quotations.map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <span>{quoteRef(r.number, q.version)} · {formatINR(q.totalPaise)}</span>
                    <span className="flex items-center gap-3">
                      <QuoteStatusBadge status={isExpired(q) ? "expired" : q.status} quotation />
                      <a href={pdfHref(r.number, q.version, token)} target="_blank" rel="noopener" className="text-forest underline">PDF</a>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel p-6" aria-labelledby="req-title">
            <h2 id="req-title" className="font-sans text-base font-semibold text-forest-deep">Your request</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
              {answers.map((a) => (
                <div key={a.label} className="contents"><dt className="text-stone">{a.label}</dt><dd className="whitespace-pre-line">{a.value}</dd></div>
              ))}
              <dt className="text-stone">Site visit</dt><dd>{r.siteVisit ? `Requested${r.preferredDate ? `, preferably ${formatYmd(r.preferredDate)}` : ""}` : "Not requested"}</dd>
              <dt className="text-stone">Timing</dt><dd>{r.timeline}</dd>
              {r.budget && <><dt className="text-stone">Budget</dt><dd>{r.budget}</dd></>}
              {r.customerNote && <><dt className="text-stone">Your note</dt><dd className="whitespace-pre-line">{r.customerNote}</dd></>}
            </dl>
            {rows.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">Measurements</h3>
                <div className="mt-2"><MeasurementList rows={rows} /></div>
              </div>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="files-title">
            <h2 id="files-title" className="font-sans text-base font-semibold text-forest-deep">Photos and documents</h2>
            {r.files.length === 0 ? (
              <p className="mt-2 text-sm text-stone">None added.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-3">
                {r.files.map((f, i) => (
                  <li key={f.id}>
                    <a href={fileHref(f.id)} target="_blank" rel="noopener" className="block">
                      {f.kind === "photo" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileHref(f.id)} alt={`${f.uploadedBy === "staff" ? "Photo from our team" : "Your photo"} ${i + 1}`} className="size-24 rounded-md object-cover" loading="lazy" />
                      ) : (
                        <span className="flex size-24 flex-col items-center justify-center gap-1 rounded-md border border-ivory-deep bg-ivory p-2 text-center text-xs">
                          <FileText className="size-6 text-forest" aria-hidden="true" /><span className="line-clamp-2 break-all">{f.originalName}</span>
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {canAddFiles && customerFiles < MAX_QUOTE_FILES && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-forest">Add more photos or documents</summary>
                <div className="mt-3"><AddQuoteFiles ids={ids} room={MAX_QUOTE_FILES - customerFiles} /></div>
              </details>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="h-title">
            <h2 id="h-title" className="font-sans text-base font-semibold text-forest-deep">History</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {r.history.map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>{h.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-40 lg:self-start">
          <section className="panel p-6 text-sm" aria-labelledby="site-title">
            <h2 id="site-title" className="flex items-center gap-2 font-sans text-base font-semibold text-forest-deep"><MapPin className="size-4" aria-hidden="true" /> Site</h2>
            {r.companyName && <p className="mt-2 font-semibold">{r.companyName}</p>}
            <address className="mt-2 not-italic leading-relaxed">
              {r.siteLine1}<br />
              {r.siteLine2 && <>{r.siteLine2}<br /></>}
              {r.siteLandmark && <>Near {r.siteLandmark}<br /></>}
              {r.siteCity}, {r.siteState} {r.sitePincode}
            </address>
            {r.gstin && <p className="mt-1 text-stone">GSTIN {r.gstin}</p>}
            <p className="mt-3">{r.customerName} · {r.phone}</p>
            <p className="break-all text-stone">{r.email}</p>
            <p className="mt-3 text-xs text-stone">Requested {dateTimeIN(r.createdAt)}</p>
          </section>
          <section className="panel p-6" aria-labelledby="help-title">
            <h2 id="help-title" className="font-sans text-base font-semibold text-forest-deep">Questions?</h2>
            <p className="mt-1 text-sm text-stone">Mention {r.number}.</p>
            <div className="mt-4"><ContactOptions topic="quote" extra={`(Quotation ${r.number})`} /></div>
          </section>
          {["new", "reviewing", "quoted", "changes_requested"].includes(r.status) && (
            <div className="px-1"><WithdrawQuote ids={ids} /></div>
          )}
        </aside>
      </div>
    </>
  );
}
