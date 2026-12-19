"use client";

import { useActionState, useState } from "react";
import { Lock } from "lucide-react";
import { placeOrderAction, type CheckoutState } from "@/actions/checkout";
import { AddressFields, Field, FormMessage, keepValuesSubmit, type AddressValues } from "@/components/forms/Field";
import { formatAddressLines } from "@/lib/address";
import { formatINR } from "@/lib/money";

type Saved = AddressValues & { id: number; label: string; isDefault: boolean; fullName: string; line1: string; city: string; state: string; pincode: string; phone: string };

export function CheckoutForm({
  customer,
  saved,
  total,
}: {
  customer: { name: string; email: string; phone: string } | null;
  saved: Saved[];
  /** In paise. Sent along, so the server can refuse the order if this is no longer the total. */
  total: number;
}) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, null);
  const [choice, setChoice] = useState<string>(String(saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? "new"));
  const e = state?.fieldErrors ?? {};

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-8" noValidate>
      <input type="hidden" name="expectedTotal" value={total} />
      <FormMessage state={state} />

      <section aria-labelledby="contact-title" className="panel p-6">
        <h2 id="contact-title" className="text-2xl">Contact details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="contactName" label="Your name" autoComplete="name" required defaultValue={customer?.name} error={e.contactName} />
          <Field name="contactPhone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={customer?.phone} error={e.contactPhone} />
          {customer ? (
            <p className="text-sm text-stone sm:col-span-2">Order updates go to <strong className="text-charcoal">{customer.email}</strong>.</p>
          ) : (
            <Field name="contactEmail" label="Email" type="email" autoComplete="email" required error={e.contactEmail} hint="We send the order confirmation and invoice link here" className="sm:col-span-2" />
          )}
        </div>
      </section>

      <section aria-labelledby="address-title" className="panel p-6">
        <h2 id="address-title" className="text-2xl">Delivery address</h2>
        {saved.length > 0 && (
          <fieldset className="mt-4">
            <legend className="sr-only">Choose a delivery address</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {saved.map((a) => (
                <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-4 text-sm ${choice === String(a.id) ? "border-forest bg-forest/5" : "border-ivory-deep"}`}>
                  <input type="radio" name="savedAddressId" value={a.id} checked={choice === String(a.id)} onChange={() => setChoice(String(a.id))} className="mt-1 accent-forest" />
                  <span>
                    <span className="font-semibold">{a.label || a.fullName}</span>
                    <br />
                    {a.fullName}, {formatAddressLines({ line1: a.line1, line2: a.line2, landmark: a.landmark, city: a.city, state: a.state, pincode: a.pincode }).join(", ")}
                    <br />
                    {a.phone}
                  </span>
                </label>
              ))}
              <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm ${choice === "new" ? "border-forest bg-forest/5" : "border-ivory-deep"}`}>
                <input type="radio" name="savedAddressId" value="" checked={choice === "new"} onChange={() => setChoice("new")} className="accent-forest" />
                <span className="font-semibold">Use a new address</span>
              </label>
            </div>
          </fieldset>
        )}
        {choice === "new" && (
          <div className="mt-4">
            <AddressFields errors={e} values={customer ? { fullName: customer.name, phone: customer.phone } : {}} />
            {customer && (
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" name="saveAddress" defaultChecked className="size-4 accent-forest" /> Save this address to my account
              </label>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="note-title" className="panel p-6">
        <h2 id="note-title" className="text-2xl">Note for us <span className="font-sans text-base font-normal text-stone">(optional)</span></h2>
        <label htmlFor="note" className="sr-only">Note for us</label>
        <textarea id="note" name="note" rows={3} maxLength={500} className="input mt-4" placeholder="Delivery timing, floor and lift access, anything we should know" />
      </section>

      <div>
        <button type="submit" disabled={pending} className="btn btn-gold h-13 w-full text-base disabled:opacity-60">
          <Lock className="size-4" aria-hidden="true" /> {pending ? "Placing your order…" : `Place order and pay ${formatINR(total)}`}
        </button>
        <p className="mt-3 text-center text-xs text-stone">Prices and stock are checked again when you place the order. Items are held for you for 30 minutes while you pay.</p>
      </div>
    </form>
  );
}
