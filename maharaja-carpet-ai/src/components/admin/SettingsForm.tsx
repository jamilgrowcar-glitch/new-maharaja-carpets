"use client";

import { useActionState } from "react";
import { saveLogoAction, saveSettingsAction, type AdminFormState } from "@/actions/admin-orders";
import { Field, FormMessage, StateSelect, keepValuesSubmit } from "@/components/forms/Field";

type S = {
  brandName: string; tagline: string; phone: string; email: string; whatsappNumber: string; addressLine: string; city: string; state: string;
  pincode: string; gstin: string; businessHours: string; deliveryFee: string; freeDeliveryAbove: string; invoicePrefix: string;
  socialFacebook: string; socialInstagram: string; socialYoutube: string; socialLinkedin: string;
};

export function SettingsForm({ values, readOnly }: { values: S; readOnly: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(saveSettingsAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="mt-6 space-y-6" noValidate>
      <FormMessage state={state} />
      <fieldset disabled={readOnly || pending} className="min-w-0 space-y-6">
        <section className="panel space-y-4 p-6">
          <h2 className="text-2xl">Business</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="brandName" label="Business / brand name" required defaultValue={values.brandName} error={e.brandName} />
            <Field name="tagline" label="Tagline" defaultValue={values.tagline} />
            <Field name="phone" label="Phone" type="tel" defaultValue={values.phone} error={e.phone} />
            <Field name="email" label="Email" type="email" defaultValue={values.email} error={e.email} />
            <Field name="whatsappNumber" label="WhatsApp number" defaultValue={values.whatsappNumber} error={e.whatsappNumber} hint="91 followed by the 10-digit number, e.g. 919876543210" />
            <Field name="businessHours" label="Opening hours" defaultValue={values.businessHours} placeholder="Mon–Sat, 10 am – 7 pm" />
          </div>
        </section>

        <section className="panel space-y-4 p-6">
          <h2 className="text-2xl">Address and GST</h2>
          <p className="field-hint">Printed on invoices. The state decides whether customers are charged CGST + SGST (same state) or IGST (other states).</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="addressLine" label="Street address" defaultValue={values.addressLine} className="sm:col-span-2" />
            <Field name="city" label="City" defaultValue={values.city} />
            <StateSelect name="state" label="State" defaultValue={values.state} error={e.state} />
            <Field name="pincode" label="PIN code" inputMode="numeric" maxLength={6} defaultValue={values.pincode} error={e.pincode} />
            <Field name="gstin" label="GSTIN" maxLength={15} defaultValue={values.gstin} error={e.gstin} hint="Leave empty if not registered; invoices then are not tax invoices" />
          </div>
        </section>

        <section className="panel space-y-4 p-6">
          <h2 className="text-2xl">Checkout</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="deliveryFee" label="Delivery charge per order (₹)" inputMode="decimal" defaultValue={values.deliveryFee} error={e.deliveryFee} hint="Including 18% GST. 0 = no charge." />
            <Field name="freeDeliveryAbove" label="Free delivery from (₹)" inputMode="decimal" defaultValue={values.freeDeliveryAbove} error={e.freeDeliveryAbove} hint="Leave empty if delivery is never free" />
            <Field name="invoicePrefix" label="Invoice number prefix" maxLength={10} defaultValue={values.invoicePrefix} error={e.invoicePrefix} hint="e.g. INV → INV/2026-27/00001" />
          </div>
        </section>

        <section className="panel space-y-4 p-6">
          <h2 className="text-2xl">Social media</h2>
          <p className="field-hint">Shown as links in the footer. Leave empty if you don&apos;t have a page.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="socialFacebook" label="Facebook" type="url" defaultValue={values.socialFacebook} error={e.socialFacebook} placeholder="https://www.facebook.com/…" />
            <Field name="socialInstagram" label="Instagram" type="url" defaultValue={values.socialInstagram} error={e.socialInstagram} placeholder="https://www.instagram.com/…" />
            <Field name="socialYoutube" label="YouTube" type="url" defaultValue={values.socialYoutube} error={e.socialYoutube} placeholder="https://www.youtube.com/…" />
            <Field name="socialLinkedin" label="LinkedIn" type="url" defaultValue={values.socialLinkedin} error={e.socialLinkedin} placeholder="https://www.linkedin.com/…" />
          </div>
        </section>
      </fieldset>
      {!readOnly && <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save settings"}</button>}
    </form>
  );
}

export function LogoForm({ logoUrl }: { logoUrl: string | null }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(saveLogoAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="mt-3 space-y-4" noValidate>
      <FormMessage state={state} />
      {logoUrl ? (
        <div className="flex flex-wrap gap-3">
          {/* Shown on both backgrounds it has to work on. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="rounded border border-ivory-deep bg-white p-3"><img src={logoUrl} alt="Current logo" className="h-10 w-auto" /></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="rounded bg-forest-deep p-3"><img src={logoUrl} alt="" className="h-10 w-auto" /></span>
        </div>
      ) : (
        <p className="text-sm text-stone">No logo uploaded. The standard arch mark is shown.</p>
      )}
      <Field name="logo" label="New logo" type="file" accept="image/png,image/webp,image/jpeg" hint="PNG with a see-through background works best. Check it is readable on white and on dark green." />
      <div className="flex gap-4">
        <button type="submit" name="intent" value="save" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Upload logo"}</button>
        {logoUrl && <button type="submit" name="intent" value="remove" disabled={pending} className="text-sm font-semibold text-red-800 hover:underline">Remove logo</button>}
      </div>
    </form>
  );
}
