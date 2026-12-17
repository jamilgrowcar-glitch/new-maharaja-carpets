"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { INDIAN_STATES } from "@/lib/india";
import { FileInput } from "@/components/forms/FileInput";

/**
 * Small form building blocks shared by the account, checkout and admin forms.
 * Each field links its label, hint and error message for screen readers.
 */

type Common = { name: string; label: string; error?: string; hint?: string; id?: string };

export function Field({ name, label, error, hint, id, className = "", ...rest }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const fid = id ?? `f-${name}`;
  const describedBy = [hint ? `${fid}-hint` : "", error ? `${fid}-err` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={fid} className="field-label">{label}{rest.required && <span aria-hidden="true"> *</span>}</label>
      {rest.type === "file" ? (
        <FileInput id={fid} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
      ) : (
        <input id={fid} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
      )}
      {hint && <p id={`${fid}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${fid}-err`} className="field-error">{error}</p>}
    </div>
  );
}

export function PasswordField({ name, label, error, hint, id, ...rest }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const fid = id ?? `f-${name}`;
  const describedBy = [hint ? `${fid}-hint` : "", error ? `${fid}-err` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={fid} className="field-label">{label}{rest.required && <span aria-hidden="true"> *</span>}</label>
      <div className="relative">
        <input id={fid} name={name} type={show ? "text" : "password"} className="input pr-12" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded text-stone hover:text-forest" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
          {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && <p id={`${fid}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${fid}-err`} className="field-error">{error}</p>}
    </div>
  );
}

export function StateSelect({ name, label, error, id, defaultValue, required }: Common & { defaultValue?: string; required?: boolean }) {
  const fid = id ?? `f-${name}`;
  return (
    <div>
      <label htmlFor={fid} className="field-label">{label}{required && <span aria-hidden="true"> *</span>}</label>
      <select id={fid} name={name} defaultValue={defaultValue ?? ""} required={required} className="input" aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-err` : undefined}>
        <option value="" disabled>Choose a state</option>
        {INDIAN_STATES.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
      </select>
      {error && <p id={`${fid}-err`} className="field-error">{error}</p>}
    </div>
  );
}

export function FormMessage({ state }: { state: { ok?: boolean; message?: string } | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // On a long form the button can be far from this message: bring it into view after every answer.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [state]);
  if (!state?.message) return null;
  return (
    <p ref={ref} role={state.ok ? "status" : "alert"} className={`scroll-my-24 rounded-md border p-4 text-sm ${state.ok ? "border-ok/30 bg-ok/5 text-ok" : "border-red-200 bg-red-50 text-red-900"}`}>
      {state.message}
    </p>
  );
}

/**
 * Submits a form through a server action without React clearing what was typed
 * (so a mistake can be fixed without filling everything in again).
 */
export function keepValuesSubmit(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Include the clicked button's name/value (e.g. status="confirmed"), as a normal form post would.
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(fd));
  };
}

export type AddressValues = Partial<Record<"fullName" | "phone" | "line1" | "line2" | "landmark" | "city" | "state" | "pincode" | "gstin" | "companyName", string>>;

/** Delivery address fields (used inside the checkout and saved-address forms). */
export function AddressFields({ values = {}, errors = {}, showBusiness = true, phoneHint = "For delivery updates", nameLabel = "Full name" }: { values?: AddressValues; errors?: Record<string, string>; showBusiness?: boolean; phoneHint?: string; nameLabel?: string }) {
  const [business, setBusiness] = useState(Boolean(values.gstin));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field name="fullName" label={nameLabel} autoComplete="name" required defaultValue={values.fullName} error={errors.fullName} />
      <Field name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={values.phone} error={errors.phone} hint={phoneHint} />
      <Field name="line1" label="House / flat no., building, street" autoComplete="address-line1" required defaultValue={values.line1} error={errors.line1} className="sm:col-span-2" />
      <Field name="line2" label="Area / locality" autoComplete="address-line2" defaultValue={values.line2} error={errors.line2} className="sm:col-span-2" />
      <Field name="landmark" label="Landmark" defaultValue={values.landmark} error={errors.landmark} />
      <Field name="city" label="City" autoComplete="address-level2" required defaultValue={values.city} error={errors.city} />
      <StateSelect name="state" label="State" required defaultValue={values.state} error={errors.state} />
      <Field name="pincode" label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} required defaultValue={values.pincode} error={errors.pincode} />
      {showBusiness && (
        <div className="sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={business} onChange={(e) => setBusiness(e.target.checked)} className="size-4 accent-forest" />
            Buying for a business? Add your GSTIN to the invoice
          </label>
          {business && (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field name="gstin" label="GSTIN" maxLength={15} autoCapitalize="characters" defaultValue={values.gstin} error={errors.gstin} />
              <Field name="companyName" label="Registered business name" defaultValue={values.companyName} error={errors.companyName} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
