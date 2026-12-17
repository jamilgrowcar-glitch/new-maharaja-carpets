"use client";

import { useActionState, useState } from "react";
import { Send } from "lucide-react";
import { createQuoteRequestAction, type QuoteFormState } from "@/actions/quotes";
import { AddressFields, Field, FormMessage, keepValuesSubmit, type AddressValues } from "@/components/forms/Field";
import { QuestionField } from "@/components/booking/BookingForm";
import { FilePicker } from "@/components/quotes/FilePicker";
import { MeasurementTable } from "@/components/quotes/MeasurementTable";
import { formatAddressLines } from "@/lib/address";
import { BUDGETS, PROJECT_TYPES, TIMELINES } from "@/lib/quote-labels";

type Saved = { id: number; label: string; isDefault: boolean; fullName: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string; gstin: string; companyName: string };

export function QuoteRequestForm({
  initialType,
  source,
  minDate,
  customer,
  saved,
}: {
  initialType: string;
  source: { product?: string; service?: string; category?: string; label: string };
  minDate: string;
  customer: { name: string; email: string; phone: string } | null;
  saved: Saved[];
}) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(createQuoteRequestAction, null);
  const e = state?.fieldErrors ?? {};
  const [typeKey, setTypeKey] = useState(initialType);
  const type = PROJECT_TYPES[typeKey];
  const [siteVisit, setSiteVisit] = useState(true);
  const [addr, setAddr] = useState<string>(String(saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? "new"));
  let n = 0;
  const step = () => ++n;

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="grid gap-8 lg:grid-cols-[1fr_21rem]" noValidate>
      <div className="min-w-0 space-y-6">
        <FormMessage state={state} />
        {source.product && <input type="hidden" name="product" value={source.product} />}
        {source.service && <input type="hidden" name="service" value={source.service} />}
        {source.category && <input type="hidden" name="category" value={source.category} />}

        <section className="panel p-6" aria-labelledby="type-title">
          <h2 id="type-title" className="text-2xl">{step()}. What is the quotation for?</h2>
          {source.label && <p className="mt-2 text-sm text-stone">You were looking at: <strong className="text-charcoal">{source.label}</strong></p>}
          <fieldset className="mt-4 min-w-0">
            <legend className="sr-only">Project type</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(PROJECT_TYPES).map(([key, t]) => (
                <label
                  key={key}
                  className={`relative flex cursor-pointer flex-col rounded-lg border p-4 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest ${typeKey === key ? "border-forest bg-forest/5" : "border-ivory-deep bg-white hover:border-forest"}`}
                >
                  <input type="radio" name="projectType" value={key} checked={typeKey === key} onChange={() => setTypeKey(key)} className="sr-only" />
                  <span className="font-semibold text-forest-deep">{t.label}</span>
                  <span className="mt-1 text-stone">{t.short}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {e.projectType && <p className="field-error">{e.projectType}</p>}
        </section>

        {type && (
          <section className="panel p-6" aria-labelledby="about-title">
            <h2 id="about-title" className="text-2xl">{step()}. About the project</h2>
            <div key={typeKey} className="mt-4 grid gap-4 sm:grid-cols-2">
              {type.questions.map((q) => <QuestionField key={q.key} q={q} error={e[`q_${q.key}`]} />)}
            </div>
          </section>
        )}

        {type?.measure.use && (
          <section className="panel p-6" aria-labelledby="m-title">
            <h2 id="m-title" className="text-2xl">{step()}. Measurements <span className="font-sans text-base font-normal text-stone">(optional)</span></h2>
            <p className="mt-1 text-sm text-stone">{type.measure.hint} Leave this empty if you’d like us to measure.</p>
            <MeasurementTable key={typeKey} dims={type.measure.dims} errors={e} />
          </section>
        )}

        <section className="panel p-6" aria-labelledby="files-title">
          <h2 id="files-title" className="text-2xl">{step()}. Photos and drawings <span className="font-sans text-base font-normal text-stone">(optional)</span></h2>
          <p className="mt-1 text-sm text-stone">Photos of the space, floor plans, design references or a list of items. Only you and our team can see them.</p>
          <FilePicker error={e.files} />
        </section>

        <section className="panel p-6" aria-labelledby="when-title">
          <h2 id="when-title" className="text-2xl">{step()}. Site visit and timing</h2>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" name="siteVisit" checked={siteVisit} onChange={(ev) => setSiteVisit(ev.target.checked)} className="mt-0.5 size-4 accent-forest" />
            <span><strong>Please visit to measure and assess.</strong> <span className="text-stone">We call you to agree a time. Any visit charge is told to you before the visit.</span></span>
          </label>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {siteVisit && (
              <Field name="preferredDate" label="Preferred visit date" type="date" min={minDate} error={e.preferredDate} hint="Optional" />
            )}
            <div>
              <label htmlFor="f-timeline" className="field-label">When do you need the work done?<span aria-hidden="true"> *</span></label>
              <select id="f-timeline" name="timeline" defaultValue="" className="input" aria-invalid={e.timeline ? true : undefined}>
                <option value="" disabled>Choose</option>
                {TIMELINES.map((t) => <option key={t}>{t}</option>)}
              </select>
              {e.timeline && <p className="field-error">{e.timeline}</p>}
            </div>
            <div>
              <label htmlFor="f-budget" className="field-label">Budget <span className="font-normal text-stone">(optional)</span></label>
              <select id="f-budget" name="budget" defaultValue="" className="input" aria-invalid={e.budget ? true : undefined}>
                <option value="">Prefer not to say</option>
                {BUDGETS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          </div>
        </section>

        <section className="panel p-6" aria-labelledby="addr-title">
          <h2 id="addr-title" className="text-2xl">{step()}. Site address</h2>
          <p className="mt-1 text-sm text-stone">Where the work is, or where to deliver.</p>
          {saved.length > 0 && (
            <fieldset className="mt-4 min-w-0">
              <legend className="sr-only">Choose an address</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {saved.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-4 text-sm ${addr === String(a.id) ? "border-forest bg-forest/5" : "border-ivory-deep"}`}>
                    <input type="radio" name="savedAddressId" value={a.id} checked={addr === String(a.id)} onChange={() => setAddr(String(a.id))} className="mt-1 accent-forest" />
                    <span>
                      <span className="font-semibold">{a.companyName || a.label || a.fullName}</span>
                      <br />
                      {formatAddressLines(a).join(", ")}
                      {a.gstin && <><br /><span className="text-stone">GSTIN {a.gstin}</span></>}
                    </span>
                  </label>
                ))}
                <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm ${addr === "new" ? "border-forest bg-forest/5" : "border-ivory-deep"}`}>
                  <input type="radio" name="savedAddressId" value="" checked={addr === "new"} onChange={() => setAddr("new")} className="accent-forest" />
                  <span className="font-semibold">Use a different address</span>
                </label>
              </div>
            </fieldset>
          )}
          {addr === "new" && (
            <div className="mt-4">
              <AddressFields
                errors={e}
                nameLabel="Contact person at the site"
                phoneHint="Our team calls this number about the visit"
                values={customer ? ({ fullName: customer.name, phone: customer.phone } satisfies AddressValues) : {}}
              />
              {customer && (
                <label className="mt-4 flex items-center gap-2 text-sm">
                  <input type="checkbox" name="saveAddress" defaultChecked className="size-4 accent-forest" /> Save this address to my account
                </label>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-stone">Add your GSTIN if the quotation and invoice should be in your business’s name.</p>
        </section>

        <section className="panel p-6" aria-labelledby="contact-title">
          <h2 id="contact-title" className="text-2xl">{step()}. Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field name="contactName" label="Your name" autoComplete="name" required defaultValue={customer?.name} error={e.contactName} />
            <Field name="contactPhone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={customer?.phone} error={e.contactPhone} />
            {customer ? (
              <p className="text-sm text-stone sm:col-span-2">The quotation will be sent to <strong className="text-charcoal">{customer.email}</strong>.</p>
            ) : (
              <Field name="contactEmail" label="Email" type="email" autoComplete="email" required error={e.contactEmail} hint="We send the quotation and a link to view it here" className="sm:col-span-2" />
            )}
          </div>
          <label htmlFor="note" className="field-label mt-4">Anything else? <span className="font-normal text-stone">(optional)</span></label>
          <textarea id="note" name="note" rows={3} maxLength={2000} className="input" placeholder="Brands or colours you like, access or timing limits, questions for us…" />
        </section>
      </div>

      <aside className="lg:sticky lg:top-40 lg:self-start">
        <div className="panel p-6">
          <h2 className="text-2xl">Your request</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-stone">For</dt><dd className="font-semibold">{type?.label ?? "Not chosen yet"}</dd></div>
            <div><dt className="text-stone">Site visit</dt><dd>{siteVisit ? "Yes, please visit to measure" : "Not needed"}</dd></div>
          </dl>
          <ol className="mt-5 space-y-2 border-t border-ivory-deep pt-4 text-sm text-stone">
            <li><strong className="text-charcoal">1.</strong> We review your request{siteVisit ? " and visit to measure" : ""}.</li>
            <li><strong className="text-charcoal">2.</strong> You receive a detailed quotation with GST, to view or download.</li>
            <li><strong className="text-charcoal">3.</strong> Approve it online, or ask for changes.</li>
          </ol>
          <button type="submit" disabled={pending} className="btn btn-gold mt-5 h-12 w-full disabled:opacity-60">
            <Send className="size-4" aria-hidden="true" /> {pending ? "Sending…" : "Send request"}
          </button>
          <p className="mt-3 text-center text-xs text-stone">Asking for a quotation doesn’t commit you to anything.</p>
        </div>
      </aside>
    </form>
  );
}
