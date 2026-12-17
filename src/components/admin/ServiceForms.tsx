"use client";

import { useActionState } from "react";
import {
  deleteServiceAction, deleteServiceCategoryAction, saveServiceAction, saveServiceCategoryAction, type ServiceFormState,
} from "@/actions/admin-services";
import { Field, FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { CheckBox, SelectBox, SeoFields, TextArea } from "@/components/admin/FormKit";

const DIVISIONS = [
  { value: "flooring", label: "Flooring, blinds and carpets" },
  { value: "installation", label: "Installation and interiors" },
  { value: "furniture", label: "Furniture repair" },
  { value: "cleaning", label: "Cleaning" },
];

export function ServiceCategoryForm({ initial }: {
  initial: { id?: number; name: string; slug: string; division: string; summary: string; description: string; sortOrder: number; isActive: boolean; seoTitle: string; seoDescription: string };
}) {
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(saveServiceCategoryAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Name" required defaultValue={initial.name} maxLength={100} error={e.name} />
        {initial.id ? (
          <div>
            <p className="field-label">Web address</p>
            <p className="input bg-ivory/60 text-stone">/services/{initial.slug}</p>
            <p className="field-hint">Fixed once created: links and the booking form use it.</p>
          </div>
        ) : (
          <Field name="slug" label="Web address" defaultValue={initial.slug} maxLength={100} placeholder="Made from the name if empty" error={e.slug} hint="Can't be changed later" />
        )}
        <SelectBox name="division" label="Group" defaultValue={initial.division} options={DIVISIONS} error={e.division} hint="The heading it is listed under on the Services page" />
        <Field name="sortOrder" label="Sort order" type="number" defaultValue={initial.sortOrder} hint="Lower numbers come first" />
      </div>
      <TextArea name="summary" label="Short summary" defaultValue={initial.summary} maxLength={300} rows={2} error={e.summary} hint="Shown on the services list and at the top of the page" />
      <TextArea name="description" label="Description" defaultValue={initial.description} maxLength={5000} rows={7} error={e.description} hint="Optional. Shown above the list of services. Leave a blank line between paragraphs. Describe only what you actually offer." />
      <CheckBox name="isActive" label="Show on website" defaultChecked={initial.isActive} />
      <SeoFields title={initial.seoTitle} description={initial.seoDescription} errors={e} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : initial.id ? "Save" : "Create category"}</button>
    </form>
  );
}

export function ServiceForm({ initial, categories }: {
  initial: { id?: number; name: string; slug: string; categoryId: number | ""; summary: string; bookingMode: string; startingPrice: string; sortOrder: number; isActive: boolean };
  categories: { id: number; name: string }[];
}) {
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(saveServiceAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Name" required defaultValue={initial.name} maxLength={120} error={e.name} />
        {initial.id ? (
          <div>
            <p className="field-label">Web address</p>
            <p className="input bg-ivory/60 text-stone">{initial.slug}</p>
            <p className="field-hint">Fixed once created: booking links use it.</p>
          </div>
        ) : (
          <Field name="slug" label="Web address" defaultValue={initial.slug} maxLength={100} placeholder="Made from the name if empty" error={e.slug} hint="Can't be changed later" />
        )}
        <SelectBox
          name="categoryId"
          label="Category"
          required
          defaultValue={initial.categoryId}
          options={[{ value: "", label: "Choose…" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          error={e.categoryId}
        />
        <SelectBox
          name="bookingMode"
          label="How customers order it"
          defaultValue={initial.bookingMode}
          options={[
            { value: "book", label: "Book a date and time" },
            { value: "quote", label: "Site visit first, then a quotation" },
          ]}
        />
        <Field
          name="startingPrice"
          label="Starting price (₹)"
          inputMode="decimal"
          defaultValue={initial.startingPrice}
          error={e.startingPrice}
          hint="Optional. Shown as “From ₹…”. Leave empty if the price is confirmed later."
        />
        <Field name="sortOrder" label="Sort order" type="number" defaultValue={initial.sortOrder} />
      </div>
      <TextArea name="summary" label="Short summary" defaultValue={initial.summary} maxLength={300} rows={2} hint="Optional one line under the service name" />
      <CheckBox name="isActive" label="Show on website and accept bookings" defaultChecked={initial.isActive} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : initial.id ? "Save" : "Create service"}</button>
    </form>
  );
}

export function DeleteServiceThing({ id, kind }: { id: number; kind: "service" | "category" }) {
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(kind === "service" ? deleteServiceAction : deleteServiceCategoryAction, null);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Delete this ${kind}? This can't be undone.`)) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">Delete {kind}</button>
    </form>
  );
}
