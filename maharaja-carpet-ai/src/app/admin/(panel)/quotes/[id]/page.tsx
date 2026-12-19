import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileText, Phone } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { MeasurementList, pdfHref, QuotationTable, QuoteStatusBadge } from "@/components/quotes/QuoteBits";
import { QuoteBuilder, type BuilderItem } from "@/components/admin/QuoteBuilder";
import {
  ConvertToOrderForm, CreateJobForm, DeleteDraftButton, QuoteAssignForm, QuoteNoteForm, QuoteStatusForm, RecordApprovalForm, SendDraftButton, StaffQuoteFilesForm,
} from "@/components/admin/QuoteActions";
import { BookingStatusBadge } from "@/components/booking/BookingBits";
import { formatINR } from "@/lib/money";
import { formatYmd } from "@/lib/booking-dates";
import { parseAnswers } from "@/lib/booking-questions";
import { parseMeasurements, totalAreaSqFt } from "@/lib/quote-math";
import { taxTypeFor } from "@/lib/order-math";
import { PROJECT_TYPES, quoteRef } from "@/lib/quote-labels";
import { isExpired, quoteLink, today, validUntilDefault } from "@/lib/quotes";
import { telHref, whatsappHref } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Quotation request" };

type Props = { params: Promise<{ id: string }> };

const rupees = (paise: number) => (paise / 100).toFixed(2).replace(/\.00$/, "");

export default async function AdminQuotePage({ params }: Props) {
  const staff = await requireStaff("quotes.view");
  const { id } = await params;
  const r = await db.quoteRequest.findUnique({
    where: { id: Number(id) || 0 },
    include: {
      files: { orderBy: { createdAt: "asc" } },
      history: { orderBy: { createdAt: "asc" } },
      quotations: { orderBy: { version: "desc" }, include: { items: { orderBy: { sortOrder: "asc" } } } },
      orders: { orderBy: { createdAt: "desc" }, select: { id: true, number: true, status: true, paymentStatus: true, totalPaise: true } },
      bookings: { orderBy: { date: "asc" }, select: { id: true, number: true, date: true, slotLabel: true, status: true } },
      assignedTo: { select: { name: true } },
      user: { select: { id: true } },
    },
  });
  if (!r) notFound();
  const edit = can(staff, "quotes.edit");
  const settings = await getSiteSettings();

  const draft = r.quotations.find((q) => q.status === "draft");
  const sent = r.quotations.filter((q) => q.status !== "draft");
  const latestSent = sent[0];
  const approved = r.quotations.find((q) => q.status === "approved");
  const canQuote = edit && ["new", "reviewing", "quoted", "changes_requested"].includes(r.status);
  const openOrder = r.orders.find((o) => o.status !== "cancelled");

  const [slots, team, people, validDefault] = await Promise.all([
    edit && approved ? db.bookingSlot.findMany({ orderBy: { startMinutes: "asc" }, select: { id: true, label: true, isActive: true } }) : [],
    edit ? db.user.findMany({ where: { kind: "staff", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, roles: { select: { role: { select: { name: true } } } } } }) : [],
    db.user.findMany({ where: { id: { in: [...new Set(r.history.map((h) => h.byUserId).filter((x): x is number => x != null))] } }, select: { id: true, name: true } }),
    validUntilDefault(),
  ]);
  const staffList = team.map((t) => ({ id: t.id, name: t.name, roles: t.roles.map((x) => x.role.name).join(", ") }));
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const answers = parseAnswers(r.details);
  const rows = parseMeasurements(r.measurements);
  const type = PROJECT_TYPES[r.projectType];
  const fileHref = (fid: number) => `/quote/${r.number}/file/${fid}`;

  // The builder edits the open draft, or starts a new version from the latest sent one (or empty).
  const base = draft ?? latestSent;
  const builderItems: BuilderItem[] = (base?.items ?? []).map((it) => ({
    kind: it.kind, description: it.description, details: it.details, hsnSac: it.hsnSac, unit: it.unit,
    quantity: String(it.quantity), rate: rupees(it.ratePaise), discount: it.discountPercent ? String(it.discountPercent) : "", gstRate: String(it.gstRate),
  }));
  const builderInitial = {
    title: base?.title ?? (type ? `${type.label}${r.siteCity ? `, ${r.siteCity}` : ""}` : ""),
    validUntil: draft ? (draft.validUntil < today() ? validDefault : draft.validUntil) : validDefault,
    advancePercent: base?.advancePercent ?? 0,
    terms: base?.terms ?? settings.quoteTerms,
    message: draft?.message ?? "",
    items: builderItems,
  };

  return (
    <div>
      <Link href="/admin/quotes" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Quotations</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{r.number}</h1>
        <QuoteStatusBadge status={r.status} />
      </div>
      <p className="mt-1 text-stone">{type?.label ?? r.projectType}{r.sourceLabel ? ` · ${r.sourceLabel}` : ""}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {/* What happens next */}
          {r.status === "changes_requested" && latestSent?.response && (
            <section className="rounded-card border border-gold/40 bg-gold/10 p-5 text-sm">
              <p className="font-semibold">The customer asked for changes to {quoteRef(r.number, latestSent.version)}:</p>
              <p className="mt-1 whitespace-pre-line">{latestSent.response}</p>
            </section>
          )}
          {approved && (
            <section className="panel border-forest/40 p-6" aria-labelledby="ap-title">
              <h2 id="ap-title" className="text-2xl">Approved: {quoteRef(r.number, approved.version)} · {formatINR(approved.totalPaise)}</h2>
              <p className="mt-1 text-sm text-stone">
                {approved.approvedVia === "customer" ? `Approved online by ${approved.acceptedName}` : `Recorded by staff: ${approved.acceptedName}`}
                {approved.respondedAt ? `, ${dateTimeIN(approved.respondedAt)}` : ""}
                {approved.acceptedIp ? ` (IP ${approved.acceptedIp})` : ""}
              </p>
              {approved.response && <p className="mt-2 text-sm">Customer note: {approved.response}</p>}
              {(r.orders.length > 0 || r.bookings.length > 0) && (
                <ul className="mt-4 space-y-2 text-sm">
                  {r.orders.map((o) => (
                    <li key={o.id}>Order <Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest underline">{o.number}</Link> · {formatINR(o.totalPaise)} · {o.paymentStatus === "paid" ? "Paid" : o.status === "cancelled" ? "Cancelled" : "Waiting for payment"}</li>
                  ))}
                  {r.bookings.map((b) => (
                    <li key={b.id} className="flex flex-wrap items-center gap-2">Job <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-forest underline">{b.number}</Link> · {formatYmd(b.date)}, {b.slotLabel} <BookingStatusBadge status={b.status} /></li>
                  ))}
                </ul>
              )}
              {edit && (
                <div className="mt-5 grid gap-6 border-t border-ivory-deep pt-5 md:grid-cols-2">
                  <div>
                    <h3 className="font-sans text-base font-semibold text-forest-deep">Turn into an order</h3>
                    <p className="mt-1 text-xs text-stone">For goods or work the customer pays for online.</p>
                    <div className="mt-3">{openOrder ? <p className="text-sm">Order {openOrder.number} already exists.</p> : <ConvertToOrderForm requestId={r.id} total={formatINR(approved.totalPaise)} />}</div>
                  </div>
                  <div>
                    <h3 className="font-sans text-base font-semibold text-forest-deep">Schedule the work</h3>
                    <p className="mt-1 text-xs text-stone">Adds a job to Bookings. Add several for work over more than one day.</p>
                    <div className="mt-3"><CreateJobForm requestId={r.id} slots={slots} staff={staffList} defaultDate={r.preferredDate && r.preferredDate >= today() ? r.preferredDate : today()} defaultTitle={approved.title || (type?.label ?? "")} /></div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* The draft, if any */}
          {draft && (
            <section className="panel border-gold/50 p-6" aria-labelledby="dr-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="dr-title" className="text-2xl">Draft {quoteRef(r.number, draft.version)} · {formatINR(draft.totalPaise)}</h2>
                <a href={pdfHref(r.number, draft.version)} target="_blank" rel="noopener" className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> Preview PDF</a>
              </div>
              <p className="mt-1 text-sm text-stone">Not sent yet. Last saved {dateTimeIN(draft.updatedAt)}. Valid until {formatYmd(draft.validUntil)}.</p>
              {canQuote && (
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <SendDraftButton quotationId={draft.id} total={formatINR(draft.totalPaise)} />
                  <DeleteDraftButton quotationId={draft.id} />
                </div>
              )}
            </section>
          )}

          {canQuote && (
            <section className="panel p-6" aria-labelledby="qb-title">
              <h2 id="qb-title" className="text-2xl">{draft ? `Edit draft version ${draft.version}` : latestSent ? `New version (${latestSent.version + 1}), starting from version ${latestSent.version}` : "Prepare the quotation"}</h2>
              <p className="mt-1 text-sm text-stone">
                Place of supply: {r.siteState}. {taxTypeFor(settings.state, r.siteState) === "intra" ? "Same state as your business: CGST + SGST." : taxTypeFor(settings.state, r.siteState) === "inter" ? "Different state from your business: IGST." : ""}
              </p>
              <div className="mt-5">
                <QuoteBuilder
                  key={draft ? `d${draft.id}-${draft.updatedAt.getTime()}` : `n${latestSent?.id ?? 0}`}
                  requestId={r.id}
                  quotationId={draft?.id ?? null}
                  taxType={taxTypeFor(settings.state, r.siteState)}
                  initial={builderInitial}
                  areaSqFt={totalAreaSqFt(rows)}
                />
              </div>
            </section>
          )}

          {/* Sent versions */}
          {sent.length > 0 && (
            <section className="panel p-6" aria-labelledby="sv-title">
              <h2 id="sv-title" className="text-2xl">Sent quotations</h2>
              <div className="mt-4 space-y-6">
                {sent.map((q, i) => {
                  const shown = isExpired(q) ? "expired" : q.status;
                  return (
                    <details key={q.id} open={i === 0} className="rounded-lg border border-ivory-deep p-4">
                      <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                        <span className="font-semibold">{quoteRef(r.number, q.version)}</span>
                        <span>{formatINR(q.totalPaise)}</span>
                        <QuoteStatusBadge status={shown} quotation />
                        <span className="text-sm text-stone">sent {q.sentAt ? dateTimeIN(q.sentAt) : ""} · valid until {formatYmd(q.validUntil)}</span>
                      </summary>
                      <div className="mt-4">
                        <QuotationTable items={q.items} totals={q} />
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <a href={pdfHref(r.number, q.version)} target="_blank" rel="noopener" className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> PDF</a>
                          {q.response && q.status !== "approved" && <p className="text-sm">Customer: “{q.response}”</p>}
                        </div>
                        {edit && i === 0 && ["sent", "changes_requested"].includes(q.status) && ["quoted", "changes_requested"].includes(r.status) && (
                          <details className="mt-4">
                            <summary className="cursor-pointer text-sm font-semibold text-forest">The customer approved by phone, WhatsApp or email</summary>
                            <div className="mt-3"><RecordApprovalForm quotationId={q.id} /></div>
                          </details>
                        )}
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          )}

          <section className="panel p-6" aria-labelledby="req-title">
            <h2 id="req-title" className="text-2xl">The request</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
              {answers.map((a) => (
                <div key={a.label} className="contents"><dt className="text-stone">{a.label}</dt><dd className="whitespace-pre-line">{a.value}</dd></div>
              ))}
              <dt className="text-stone">Site visit</dt><dd>{r.siteVisit ? `Requested${r.preferredDate ? `, preferably ${formatYmd(r.preferredDate, { long: true })}` : ""}` : "Not requested"}</dd>
              <dt className="text-stone">Timing</dt><dd>{r.timeline}</dd>
              <dt className="text-stone">Budget</dt><dd>{r.budget || "Not given"}</dd>
              {r.customerNote && <><dt className="text-stone">Customer note</dt><dd className="whitespace-pre-line">{r.customerNote}</dd></>}
              {r.sourceUrl && <><dt className="text-stone">Came from</dt><dd><Link href={r.sourceUrl} target="_blank" className="text-forest underline">{r.sourceLabel}</Link></dd></>}
            </dl>
            {rows.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">Customer’s measurements</h3>
                <div className="mt-2"><MeasurementList rows={rows} /></div>
              </div>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="f-title">
            <h2 id="f-title" className="text-2xl">Files</h2>
            {r.files.length === 0 ? (
              <p className="mt-2 text-sm text-stone">No files.</p>
            ) : (
              <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {r.files.map((f, i) => (
                  <li key={f.id}>
                    <a href={fileHref(f.id)} target="_blank" rel="noopener" className="block aspect-square overflow-hidden rounded-md bg-ivory">
                      {f.kind === "photo" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileHref(f.id)} alt={`${f.uploadedBy === "staff" ? "Team" : "Customer"} file ${i + 1}`} className="size-full object-cover" loading="lazy" />
                      ) : (
                        <span className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-xs"><FileText className="size-6 text-forest" aria-hidden="true" /><span className="line-clamp-2 break-all">{f.originalName}</span></span>
                      )}
                    </a>
                    <p className="mt-1 text-xs text-stone">{f.uploadedBy === "staff" ? "Team" : "Customer"} · {(f.sizeBytes / 1024 / 1024).toFixed(1)} MB</p>
                  </li>
                ))}
              </ul>
            )}
            {edit && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-forest">Add site photos, drawings or measurement sheets</summary>
                <p className="mt-2 text-xs text-stone">The customer can see these on their quotation page.</p>
                <div className="mt-3"><StaffQuoteFilesForm requestId={r.id} /></div>
              </details>
            )}
          </section>

          <section className="panel p-6" aria-labelledby="h-title">
            <h2 id="h-title" className="text-2xl">History</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {r.history.map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>
                    {h.internal ? <span className="text-stone">{h.note} <em>(staff only)</em></span> : h.note}
                    {h.byUserId && <span className="text-stone">: {nameOf.get(h.byUserId) ?? "staff"}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {edit && !["converted"].includes(r.status) && (
            <section className="panel p-6" aria-labelledby="st-title">
              <h2 id="st-title" className="text-2xl">Request status</h2>
              <div className="mt-4"><QuoteStatusForm requestId={r.id} status={r.status} /></div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="panel p-6 text-sm" aria-labelledby="c-title">
            <h2 id="c-title" className="font-sans text-base font-semibold text-forest-deep">Customer</h2>
            {r.companyName && <p className="mt-2 font-semibold">{r.companyName}</p>}
            {r.gstin && <p className="text-stone">GSTIN {r.gstin}</p>}
            <p className="mt-2 font-semibold">{r.customerName}</p>
            <p className="flex flex-wrap gap-3">
              <a href={telHref(r.phone)} className="inline-flex items-center gap-1 text-forest underline"><Phone className="size-3.5" aria-hidden="true" /> {r.phone}</a>
              <a href={whatsappHref(r.phone, `Hello ${r.customerName}, this is ${settings.brandName} about your quotation request ${r.number}.`)} target="_blank" rel="noopener noreferrer" className="text-forest underline">WhatsApp</a>
            </p>
            <p className="break-all text-stone">{r.email}</p>
            <p className="mt-1 text-xs text-stone">{r.user ? "Has an account" : "Sent as a guest"}</p>
            <address className="mt-3 not-italic leading-relaxed">
              {r.siteLine1}<br />
              {r.siteLine2 && <>{r.siteLine2}<br /></>}
              {r.siteLandmark && <>Near {r.siteLandmark}<br /></>}
              {r.siteCity}, {r.siteState} {r.sitePincode}
            </address>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([r.siteLine1, r.siteLine2, r.siteCity, r.siteState, r.sitePincode].filter(Boolean).join(", "))}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-forest underline">
              Open in Maps <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
            <p className="mt-3 text-xs text-stone">Received {dateTimeIN(r.createdAt)}</p>
            <p className="mt-2 text-xs"><Link href={quoteLink(r)} target="_blank" className="text-forest underline">Customer’s view of this request</Link></p>
          </section>

          <section className="panel p-6" aria-labelledby="as-title">
            <h2 id="as-title" className="font-sans text-base font-semibold text-forest-deep">Handled by</h2>
            {edit ? <div className="mt-3"><QuoteAssignForm requestId={r.id} current={r.assignedToId} staff={staffList} /></div> : <p className="mt-2 text-sm">{r.assignedTo?.name ?? "Not assigned"}</p>}
          </section>

          <section className="panel p-6" aria-labelledby="n-title">
            <h2 id="n-title" className="font-sans text-base font-semibold text-forest-deep">Team note</h2>
            {edit ? <div className="mt-3"><QuoteNoteForm requestId={r.id} note={r.adminNote} /></div> : <p className="mt-2 whitespace-pre-line text-sm">{r.adminNote || "None"}</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
