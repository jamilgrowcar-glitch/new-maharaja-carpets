"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, Camera, X } from "lucide-react";
import { createBookingAction, type BookingFormState } from "@/actions/bookings";
import { AddressFields, Field, FormMessage, keepValuesSubmit, type AddressValues } from "@/components/forms/Field";
import { questionsFor, type Question } from "@/lib/booking-questions";
import { formatAddressLines } from "@/lib/address";
import { VISIT_TYPE_LABEL } from "@/lib/booking-labels";
import type { DayAvailability } from "@/lib/bookings";

export type ServiceOption = { id: number; name: string; slug: string; categorySlug: string; categoryName: string; visitType: string; priceLabel: string };
type Saved = { id: number; label: string; isDefault: boolean; fullName: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string };

const MAX_PHOTOS = 6;

export function BookingForm({
  services,
  initialServiceId,
  days,
  customer,
  saved,
}: {
  services: ServiceOption[];
  initialServiceId: number | null;
  days: DayAvailability[];
  customer: { name: string; email: string; phone: string } | null;
  saved: Saved[];
}) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(createBookingAction, null);
  const e = state?.fieldErrors ?? {};
  const [serviceId, setServiceId] = useState<number | null>(initialServiceId);
  const service = services.find((s) => s.id === serviceId) ?? null;
  const questions = useMemo(() => (service ? questionsFor(service.categorySlug, service.slug) : []), [service]);

  const [date, setDate] = useState(days[0]?.date ?? "");
  const day = days.find((d) => d.date === date);
  const [slotId, setSlotId] = useState<number | null>(null);
  // When availability changes (after a slot fills up), drop a choice that is no longer possible.
  useEffect(() => {
    const d = days.find((x) => x.date === date);
    if (!d) setDate(days[0]?.date ?? "");
    if (slotId && !d?.slots.find((s) => s.id === slotId)?.bookable) setSlotId(null);
  }, [days, date, slotId]);

  const [addr, setAddr] = useState<string>(String(saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? "new"));

  const groups = useMemo(() => {
    const m = new Map<string, ServiceOption[]>();
    for (const s of services) m.set(s.categoryName, [...(m.get(s.categoryName) ?? []), s]);
    return [...m.entries()];
  }, [services]);

  const slotLabel = day?.slots.find((s) => s.id === slotId)?.label;

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="grid gap-8 lg:grid-cols-[1fr_22rem]" noValidate>
      <div className="min-w-0 space-y-6">
        <FormMessage state={state} />

        <section className="panel p-6" aria-labelledby="svc-title">
          <h2 id="svc-title" className="text-2xl">1. Service</h2>
          <label htmlFor="f-serviceId" className="field-label mt-4">Which service do you need?<span aria-hidden="true"> *</span></label>
          <select
            id="f-serviceId"
            name="serviceId"
            className="input"
            value={serviceId ?? ""}
            onChange={(ev) => setServiceId(Number(ev.target.value) || null)}
            aria-invalid={e.serviceId ? true : undefined}
          >
            <option value="">Choose a service</option>
            {groups.map(([cat, list]) => (
              <optgroup key={cat} label={cat}>
                {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
          {e.serviceId && <p className="field-error">{e.serviceId}</p>}
          {service && (
            <p className="mt-3 rounded-md bg-ivory p-3 text-sm">
              <strong>{VISIT_TYPE_LABEL[service.visitType]}.</strong>{" "}
              {service.visitType === "inspection"
                ? "Our specialist visits to measure and assess, then sends you a quotation. Work is scheduled once you approve it."
                : "Our team comes to do the job at the time you choose."}{" "}
              <span className="text-stone">{service.priceLabel}</span>
            </p>
          )}
        </section>

        <section className="panel p-6" aria-labelledby="when-title">
          <h2 id="when-title" className="text-2xl">2. Date and time</h2>
          {days.length === 0 ? (
            <p className="mt-3 text-sm text-red-900">No times are open for online booking right now. Please call or message us.</p>
          ) : (
            <>
              <fieldset className="mt-4 min-w-0">
                <legend className="field-label">Date</legend>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                  {days.map((d) => {
                    const [wd, rest] = d.label.split(", ");
                    return (
                      <label key={d.date} className={`relative flex min-w-[4.6rem] shrink-0 cursor-pointer flex-col items-center rounded-lg border px-2 py-2 text-center text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest ${date === d.date ? "border-forest bg-forest text-white" : "border-ivory-deep bg-white hover:border-forest"}`}>
                        <input type="radio" name="date" value={d.date} checked={date === d.date} onChange={() => { setDate(d.date); setSlotId(null); }} className="sr-only" />
                        <span className="text-xs uppercase tracking-wide opacity-80">{wd}</span>
                        <span className="font-semibold">{rest}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset className="mt-4">
                <legend className="field-label">Time</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {day?.slots.map((s) => (
                    <label
                      key={s.id}
                      className={`relative flex flex-col rounded-lg border p-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest ${!s.bookable ? "cursor-not-allowed border-ivory-deep bg-ivory text-stone" : slotId === s.id ? "cursor-pointer border-forest bg-forest/5" : "cursor-pointer border-ivory-deep bg-white hover:border-forest"}`}
                    >
                      <input type="radio" name="slotId" value={s.id} checked={slotId === s.id} disabled={!s.bookable} onChange={() => setSlotId(s.id)} className="sr-only" />
                      <span className="font-semibold">{s.label}</span>
                      <span className="text-xs">{!s.bookable ? (s.left === 0 ? "Fully booked" : "Too soon to book") : s.left === 1 ? "1 place left" : "Available"}</span>
                    </label>
                  ))}
                </div>
                {e.slot && <p className="field-error">{e.slot}</p>}
              </fieldset>
            </>
          )}
        </section>

        {service && questions.length > 0 && (
          <section className="panel p-6" aria-labelledby="q-title">
            <h2 id="q-title" className="text-2xl">3. About the job</h2>
            <div key={service.id} className="mt-4 grid gap-4 sm:grid-cols-2">
              {questions.map((q) => <QuestionField key={q.key} q={q} error={e[`q_${q.key}`]} />)}
            </div>
          </section>
        )}

        <PhotoPicker error={e.photos} />

        <section className="panel p-6" aria-labelledby="addr-title">
          <h2 id="addr-title" className="text-2xl">5. Address</h2>
          {saved.length > 0 && (
            <fieldset className="mt-4">
              <legend className="sr-only">Choose an address</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {saved.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-4 text-sm ${addr === String(a.id) ? "border-forest bg-forest/5" : "border-ivory-deep"}`}>
                    <input type="radio" name="savedAddressId" value={a.id} checked={addr === String(a.id)} onChange={() => setAddr(String(a.id))} className="mt-1 accent-forest" />
                    <span>
                      <span className="font-semibold">{a.label || a.fullName}</span>
                      <br />
                      {formatAddressLines(a).join(", ")}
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
                showBusiness={false}
                nameLabel="Name of the person at the address"
                phoneHint="Our team calls this number on the day"
                values={customer ? ({ fullName: customer.name, phone: customer.phone } satisfies AddressValues) : {}}
              />
              {customer && (
                <label className="mt-4 flex items-center gap-2 text-sm">
                  <input type="checkbox" name="saveAddress" defaultChecked className="size-4 accent-forest" /> Save this address to my account
                </label>
              )}
            </div>
          )}
        </section>

        <section className="panel p-6" aria-labelledby="contact-title">
          <h2 id="contact-title" className="text-2xl">6. Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field name="contactName" label="Your name" autoComplete="name" required defaultValue={customer?.name} error={e.contactName} />
            <Field name="contactPhone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={customer?.phone} error={e.contactPhone} hint="We call this number to confirm the booking" />
            {customer ? (
              <p className="text-sm text-stone sm:col-span-2">Booking updates go to <strong className="text-charcoal">{customer.email}</strong>.</p>
            ) : (
              <Field name="contactEmail" label="Email" type="email" autoComplete="email" required error={e.contactEmail} hint="We send the booking details and a link to manage it" className="sm:col-span-2" />
            )}
          </div>
          <label htmlFor="note" className="field-label mt-4">Anything else we should know? <span className="font-normal text-stone">(optional)</span></label>
          <textarea id="note" name="note" rows={3} maxLength={1000} className="input" placeholder="Parking, gate pass, pets at home, best time to call…" />
        </section>
      </div>

      <aside className="lg:sticky lg:top-40 lg:self-start">
        <div className="panel p-6">
          <h2 className="text-2xl">Your booking</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-stone">Service</dt><dd className="font-semibold">{service?.name ?? "Not chosen yet"}</dd></div>
            {service && <div><dt className="text-stone">Visit</dt><dd>{VISIT_TYPE_LABEL[service.visitType]}</dd></div>}
            <div><dt className="text-stone">When</dt><dd className="font-semibold">{day && slotLabel ? `${day.label}, ${slotLabel}` : "Choose a date and time"}</dd></div>
            {service && <div><dt className="text-stone">Price</dt><dd>{service.priceLabel}</dd></div>}
          </dl>
          <label className="mt-5 flex gap-2 text-sm">
            <input type="checkbox" name="agree" className="mt-0.5 size-4 shrink-0 accent-forest" aria-invalid={e.agree ? true : undefined} aria-describedby={e.agree ? "agree-err" : undefined} />
            <span>
              I understand this is a booking request: the time is confirmed when the team calls me, and the price is agreed before any work starts.
              See the <Link href="/policies/cancellation" className="text-forest underline" target="_blank">cancellation policy</Link>.
            </span>
          </label>
          {e.agree && <p id="agree-err" className="field-error">{e.agree}</p>}
          <button type="submit" disabled={pending || days.length === 0} className="btn btn-gold mt-5 h-12 w-full disabled:opacity-60">
            <CalendarCheck className="size-4" aria-hidden="true" /> {pending ? "Sending your request…" : "Request booking"}
          </button>
          <p className="mt-3 text-center text-xs text-stone">No payment is taken online for bookings.</p>
        </div>
      </aside>
    </form>
  );
}

export function QuestionField({ q, error }: { q: Question; error?: string }) {
  const id = `f-q_${q.key}`;
  const described = [q.hint ? `${id}-hint` : "", error ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined;
  const label = (
    <label htmlFor={id} className="field-label">
      {q.label}
      {q.required && <span aria-hidden="true"> *</span>}
      {q.type === "number" && q.unit && <span className="font-normal text-stone"> ({q.unit})</span>}
    </label>
  );
  const common = { id, name: `q_${q.key}`, "aria-invalid": error ? true : undefined, "aria-describedby": described } as const;
  const wide = q.type === "text" && (q.long || (q.maxLength ?? 0) > 120);
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      {label}
      {q.type === "select" ? (
        <select {...common} className="input" defaultValue="">
          <option value="">Choose</option>
          {q.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : q.type === "number" ? (
        <input {...common} type="number" inputMode="numeric" min={q.min} max={q.max} className="input" />
      ) : q.long ? (
        <textarea {...common} rows={3} maxLength={q.maxLength} className="input" />
      ) : (
        <input {...common} maxLength={q.maxLength} className="input" />
      )}
      {q.hint && <p id={`${id}-hint`} className="field-hint">{q.hint}</p>}
      {error && <p id={`${id}-err`} className="field-error">{error}</p>}
    </div>
  );
}

/** Shrinks a photo to at most 1600 px as JPEG before upload. Keeps the original if the browser can't read it. */
export async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/** Photo chooser with previews. Keeps the file input's list in step with what is shown. */
export function PhotoPicker({ error, max = MAX_PHOTOS, numbered = true }: { error?: string; max?: number; numbered?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);

  function sync(list: File[]) {
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    if (input.current) input.current.files = dt.files;
    setFiles(list.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  async function add(chosen: FileList | null) {
    const current = files.map((f) => f.file);
    const picked = [...(chosen ?? [])].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const incoming = await Promise.all(picked.map(shrink));
    const tooBig = incoming.filter((f) => f.size > 10 * 1024 * 1024);
    const ok = incoming.filter((f) => f.size <= 10 * 1024 * 1024);
    const merged = [...current, ...ok].slice(0, max);
    setNote(
      [tooBig.length ? `${tooBig.length} ${tooBig.length === 1 ? "photo is" : "photos are"} over 10 MB and ${tooBig.length === 1 ? "was" : "were"} left out.` : "", current.length + ok.length > max ? `Only ${max} photos can be added.` : ""]
        .filter(Boolean)
        .join(" "),
    );
    sync(merged);
  }

  return (
    <section className="panel p-6" aria-labelledby="ph-title">
      <h2 id="ph-title" className="text-2xl">{numbered ? "4. Photos " : "Photos "}<span className="font-sans text-base font-normal text-stone">(optional, up to {max})</span></h2>
      <p className="mt-1 text-sm text-stone">Photos of the area, stains or damage help us bring the right equipment and quote accurately. Only you and our team can see them.</p>
      <input ref={input} id="f-photos" aria-label="Photos to upload" type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" onChange={(ev) => void add(ev.target.files)} />
      {/* The visible button opens the hidden input; a second hidden input would lose the chosen files. */}
      <div className="mt-4 flex flex-wrap gap-3">
        {files.map((f, i) => (
          <div key={f.url} className="relative size-24 overflow-hidden rounded-md border border-ivory-deep bg-ivory">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.url} alt={`Photo ${i + 1} to upload`} className="size-full object-cover" />
            <button type="button" onClick={() => sync(files.filter((_, j) => j !== i).map((x) => x.file))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white/90 text-charcoal shadow" aria-label={`Remove photo ${i + 1}`}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button type="button" onClick={() => input.current?.click()} className="grid size-24 place-items-center rounded-md border-2 border-dashed border-ivory-deep text-sm text-stone hover:border-forest hover:text-forest">
            <span className="flex flex-col items-center gap-1"><Camera className="size-5" aria-hidden="true" /> Add photos</span>
          </button>
        )}
      </div>
      {note && <p role="status" className="mt-2 text-sm text-gold-ink">{note}</p>}
      {error && <p className="field-error">{error}</p>}
      <p className="mt-2 text-xs text-stone">JPG, PNG or WebP, up to 10 MB each. Location data stored in photos is removed.</p>
    </section>
  );
}
