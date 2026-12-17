"use client";

import { useActionState, useId, useState } from "react";
import { deleteCampaignAction, deleteCouponAction, saveCampaignAction, saveCouponAction, type OfferState } from "@/actions/admin-offers";
import { Field, FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { CheckBox, SelectBox, SeoFields, TextArea } from "@/components/admin/FormKit";

type Option = { id: number; label: string };

/** Tick boxes for many items, with a search box and the number chosen. */
function PickList({ name, label, options, chosen, hint }: { name: string; label: string; options: Option[]; chosen: number[]; hint?: string }) {
  const [picked, setPicked] = useState(() => new Set(chosen));
  // What was already chosen comes first, so it is visible without scrolling. The order stays put while ticking.
  const [sorted] = useState(() => [...options].sort((a, b) => Number(chosen.includes(b.id)) - Number(chosen.includes(a.id))));
  const [q, setQ] = useState("");
  const id = useId();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (o: Option) => words.every((w) => o.label.toLowerCase().includes(w));
  const none = options.length > 0 && !options.some(matches);
  return (
    <fieldset className="min-w-0 rounded-md border border-ivory-deep p-4">
      <legend className="px-1 text-sm font-semibold text-forest-deep">{label} ({picked.size} chosen)</legend>
      {hint && <p className="field-hint mb-3 mt-0">{hint}</p>}
      <label htmlFor={`${id}-q`} className="sr-only">Find in {label.toLowerCase()}</label>
      {/* Enter would save the whole form */}
      <input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Type to find" className="input" />
      <ul className="relative mt-3 max-h-64 overflow-y-auto" tabIndex={0} aria-label={label}>
        {sorted.map((o) => (
          // Hidden rows stay in the form, so searching never loses a tick.
          <li key={o.id} hidden={!matches(o)}>
            <label className="flex min-h-9 items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                name={name}
                value={o.id}
                checked={picked.has(o.id)}
                onChange={(e) => {
                  const next = new Set(picked);
                  if (e.target.checked) next.add(o.id);
                  else next.delete(o.id);
                  setPicked(next);
                }}
                className="size-4 shrink-0 accent-forest"
              />
              {o.label}
            </label>
          </li>
        ))}
      </ul>
      {none && <p className="text-sm text-stone">Nothing matches “{q}”.</p>}
      {options.length === 0 && <p className="text-sm text-stone">None yet.</p>}
    </fieldset>
  );
}

function DeleteOffer({ id, what, action: fn }: { id: number; what: string; action: (p: OfferState, fd: FormData) => Promise<OfferState> }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(fn, null);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Delete this ${what}? This can't be undone.`)) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="inline-flex min-h-10 items-center text-sm font-semibold text-red-800 hover:underline disabled:opacity-60">Delete {what}</button>
    </form>
  );
}
export const DeleteCoupon = ({ id }: { id: number }) => <DeleteOffer id={id} what="coupon" action={deleteCouponAction} />;
export const DeleteCampaign = ({ id }: { id: number }) => <DeleteOffer id={id} what="campaign" action={deleteCampaignAction} />;

export type CouponValues = {
  id?: number; code: string; description: string; kind: string; percent: string; amount: string; maxDiscount: string; minOrder: string; startsOn: string; endsOn: string;
  totalLimit: string; perCustomerLimit: string; firstOrderOnly: boolean; excludeSale: boolean; scope: string; isActive: boolean; categoryIds: number[]; productIds: number[];
};

const KIND_OPTIONS = [{ value: "percent", label: "Percentage off, e.g. 10%" }, { value: "amount", label: "Fixed amount off, e.g. ₹500" }, { value: "delivery", label: "Free delivery" }];

export function CouponForm({ initial: v, categories, products }: { initial: CouponValues; categories: Option[]; products: Option[] }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(saveCouponAction, null);
  const [kind, setKind] = useState(v.kind);
  const [scope, setScope] = useState(v.scope);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-6" noValidate>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <FormMessage state={state} />

      <section className="panel p-6" aria-labelledby="c-what">
        <h2 id="c-what" className="text-2xl">The discount</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="code" label="Code" required maxLength={24} defaultValue={v.code} error={e.code} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="[&_input]:uppercase" hint="What customers type. Letters, numbers and dashes, no spaces." />
          <Field name="description" label="Short text for customers" maxLength={120} defaultValue={v.description} error={e.description} hint="Shown next to the code in the cart. Can stay empty." />
          <SelectBox name="kind" label="Kind of discount" options={KIND_OPTIONS} value={kind} onChange={(ev) => setKind(ev.target.value)} />
          {kind === "percent" && (
            <>
              <Field key="percent" name="percent" label="Percent off" required inputMode="numeric" maxLength={2} defaultValue={v.percent} error={e.percent} />
              <Field key="max" name="maxDiscount" label="Highest discount (₹)" inputMode="decimal" defaultValue={v.maxDiscount} error={e.maxDiscount} hint="Limits what a large order can save. Empty = no limit." />
            </>
          )}
          {kind === "amount" && <Field key="amount" name="amount" label="Amount off (₹)" required inputMode="decimal" defaultValue={v.amount} error={e.amount} />}
          {kind === "delivery" && <p className="self-end pb-2 text-sm text-stone">Removes the delivery charge set in Settings. If your delivery is already free, this code changes nothing.</p>}
          <Field name="minOrder" label="Smallest order (₹)" required={kind === "amount"} inputMode="decimal" defaultValue={v.minOrder} error={e.minOrder} hint="What the items the code covers must come to. Empty = no minimum." />
        </div>
      </section>

      <section className="panel p-6" aria-labelledby="c-when">
        <h2 id="c-when" className="text-2xl">When and how often</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="startsOn" label="First day" type="date" defaultValue={v.startsOn} error={e.startsOn} hint="Empty = starts now" />
          <Field name="endsOn" label="Last day" type="date" defaultValue={v.endsOn} error={e.endsOn} hint="Works until midnight at the end of this day. Empty = no end." />
          <Field name="totalLimit" label="Uses in total" inputMode="numeric" maxLength={7} defaultValue={v.totalLimit} error={e.totalLimit} hint="Empty = no limit" />
          <Field name="perCustomerLimit" label="Uses per customer" inputMode="numeric" maxLength={7} defaultValue={v.perCustomerLimit} error={e.perCustomerLimit} hint="Counted by account, email and mobile number. Empty = no limit." />
        </div>
        <div className="mt-4 space-y-3">
          <CheckBox name="firstOrderOnly" label="Only for a customer's first order" defaultChecked={v.firstOrderOnly} />
        </div>
      </section>

      <section className="panel p-6" aria-labelledby="c-items">
        <h2 id="c-items" className="text-2xl">Which products</h2>
        <div className="mt-4 space-y-4">
          <SelectBox name="scope" label="The code works on" options={[{ value: "all", label: "Every product" }, { value: "selected", label: "Only the categories and products I choose" }]} value={scope} onChange={(ev) => setScope(ev.target.value)} error={e.scope} />
          {scope === "selected" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <PickList name="categoryIds" label="Categories" options={categories} chosen={v.categoryIds} hint="A main category includes everything under it." />
              <PickList name="productIds" label="Products" options={products} chosen={v.productIds} />
            </div>
          )}
          <CheckBox name="excludeSale" label="Leave out items that already have a sale price" defaultChecked={v.excludeSale} />
          <p className="text-sm text-stone">Codes work on products bought online. They don&apos;t apply to service bookings or quotations.</p>
        </div>
      </section>

      <div className="space-y-4">
        <CheckBox name="isActive" label="Customers can use this code" defaultChecked={v.isActive} />
        <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : v.id ? "Save coupon" : "Create coupon"}</button>
      </div>
    </form>
  );
}

export type CampaignValues = {
  id?: number; title: string; slug: string; summary: string; body: string; imageUrl: string | null; imageAlt: string; buttonLabel: string; buttonUrl: string; startsOn: string; endsOn: string;
  sortOrder: number; couponId: number; showOnHome: boolean; showInBar: boolean; isPublished: boolean; seoTitle: string; seoDescription: string; categoryIds: number[]; productIds: number[];
};

export function CampaignForm({ initial: v, categories, products, coupons }: { initial: CampaignValues; categories: Option[]; products: Option[]; coupons: Option[] }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(saveCampaignAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-6" noValidate>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <FormMessage state={state} />

      <section className="panel p-6" aria-labelledby="k-text">
        <h2 id="k-text" className="text-2xl">Text and picture</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="title" label="Title" required maxLength={90} defaultValue={v.title} error={e.title} hint="The large words on the banner" />
          <Field name="slug" label="Web address" maxLength={100} defaultValue={v.slug} error={e.slug} placeholder="Made from the title if empty" hint="The page opens at /offers/…" />
          <TextArea name="summary" label="Short text" rows={2} maxLength={200} defaultValue={v.summary} error={e.summary} className="sm:col-span-2" hint="One or two sentences under the title" />
          <TextArea name="body" label="Full text for the campaign page" rows={6} maxLength={6000} defaultValue={v.body} error={e.body} className="sm:col-span-2" hint="Optional. Start a line with ## for a heading or - for a bullet point. Write down any conditions here." />
          <div className="space-y-3">
            {v.imageUrl && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.imageUrl} alt={v.imageAlt} className="aspect-[16/9] w-full rounded object-cover" />
                <CheckBox name="removeImage" label="Remove this picture" />
              </>
            )}
            <Field name="image" label={v.imageUrl ? "Replace the picture" : "Picture"} type="file" accept="image/jpeg,image/png,image/webp" error={e.image} hint="Optional. A wide photo works best, 8 MB at most. Use only pictures you may publish." />
          </div>
          <Field name="imageAlt" label="Describe the picture" maxLength={200} defaultValue={v.imageAlt} error={e.imageAlt} hint="Read out to blind visitors" />
        </div>
      </section>

      <section className="panel p-6" aria-labelledby="k-when">
        <h2 id="k-when" className="text-2xl">When and where it shows</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="startsOn" label="First day" type="date" defaultValue={v.startsOn} error={e.startsOn} hint="Empty = as soon as it is published" />
          <Field name="endsOn" label="Last day" type="date" defaultValue={v.endsOn} error={e.endsOn} hint="Disappears by itself after this day. Empty = no end." />
          <div className="space-y-3 sm:col-span-2">
            <CheckBox name="showOnHome" label="Banner on the home page" defaultChecked={v.showOnHome} hint="The home page shows the first three campaigns. All of them are on the Offers page." />
            <CheckBox name="showInBar" label="Title in the thin bar at the top of every page" defaultChecked={v.showInBar} />
          </div>
          <Field name="sortOrder" label="Sort order" type="number" defaultValue={v.sortOrder} error={e.sortOrder} hint="Lower numbers come first" />
        </div>
      </section>

      <section className="panel p-6" aria-labelledby="k-offer">
        <h2 id="k-offer" className="text-2xl">What it offers</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <SelectBox name="couponId" label="Discount code to show" options={[{ value: 0, label: "No code" }, ...coupons.map((c) => ({ value: c.id, label: c.label }))]} defaultValue={v.couponId} error={e.couponId} hint="Create the code first under Coupons. It is shown only while customers can use it." />
          <div className="hidden sm:block" />
          <Field name="buttonLabel" label="Extra button" maxLength={40} defaultValue={v.buttonLabel} error={e.buttonLabel} placeholder="Book a service" hint="Optional, on the campaign page" />
          <Field name="buttonUrl" label="The button opens" maxLength={300} defaultValue={v.buttonUrl} error={e.buttonUrl} placeholder="/book-a-service" />
        </div>
        <p className="mt-6 text-sm text-stone">Products to show on the campaign page. If you choose none, the products covered by the code are shown.</p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <PickList name="categoryIds" label="Categories" options={categories} chosen={v.categoryIds} hint="A main category includes everything under it." />
          <PickList name="productIds" label="Products" options={products} chosen={v.productIds} />
        </div>
      </section>

      <SeoFields title={v.seoTitle} description={v.seoDescription} errors={e} />

      <div className="space-y-4">
        <CheckBox name="isPublished" label="Published" defaultChecked={v.isPublished} hint="Until you tick this, only staff can open the page." />
        <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : v.id ? "Save campaign" : "Create campaign"}</button>
      </div>
    </form>
  );
}
