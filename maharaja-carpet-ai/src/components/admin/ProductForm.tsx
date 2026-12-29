"use client";

import { useActionState, useId, useState, startTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveProductAction, type ProductFormState } from "@/actions/admin-products";
import { FormMessage } from "@/components/forms/Field";
import { PhotoEditor, type ExistingPhoto, type NewPhoto } from "./PhotoEditor";

export type ProductFormData = {
  id?: number;
  name: string;
  slug: string;
  sku: string;
  categoryId: number | "";
  brandId: number | "";
  shortDescription: string;
  description: string;
  material: string;
  colour: string;
  dimensions: string;
  size: string;
  thickness: string;
  warranty: string;
  deliveryInfo: string;
  hsnCode: string;
  installationAvailable: boolean;
  priceType: "fixed" | "quote";
  unit: string;
  price: string;
  salePrice: string;
  gstRate: number;
  priceIncludesTax: boolean;
  stock: number;
  lowStockThreshold: number;
  isPublished: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  sortOrder: number;
  seoTitle: string;
  seoDescription: string;
  images: { id: number; url: string; alt: string }[];
  variants: VariantRow[];
  specs: { label: string; value: string }[];
};

/** loadedStock: stock when the form was opened, so the server applies only the change typed here. */
type VariantRow = { id?: number; name: string; sku: string; colour: string; size: string; price: string; salePrice: string; stock: number; loadedStock?: number; isActive: boolean };
type CategoryGroup = { id: number; name: string; children: { id: number; name: string }[] };

const GST_RATES = [0, 5, 12, 18, 28];

let rowKey = 0;
const withKey = <T,>(r: T) => ({ ...r, key: ++rowKey });

export function ProductForm({
  initial,
  categories,
  brands,
  units,
  readOnly = false,
}: {
  initial: ProductFormData;
  categories: CategoryGroup[];
  brands: { id: number; name: string }[];
  units: string[];
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(saveProductAction, null);
  const [priceType, setPriceType] = useState(initial.priceType);
  const [variants, setVariants] = useState(() => initial.variants.map(withKey));
  const [specs, setSpecs] = useState(() => initial.specs.map(withKey));
  const [images, setImages] = useState<ExistingPhoto[]>(() => initial.images.map((i) => ({ ...i, remove: false })));
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  const err = state?.fieldErrors ?? {};
  const uid = useId();

  const field = (name: keyof ProductFormData | "newImages") => ({
    id: `${uid}-${name}`,
    name,
    "aria-invalid": err[name] ? true : undefined,
    "aria-describedby": err[name] ? `${uid}-${name}-err` : undefined,
  });
  const Label = ({ name, children }: { name: string; children: React.ReactNode }) => (
    <label htmlFor={`${uid}-${name}`} className="field-label">{children}</label>
  );
  const ErrorText = ({ name }: { name: string }) =>
    err[name] ? <p id={`${uid}-${name}-err`} className="field-error">{err[name]}</p> : null;

  return (
    <form
      // Fallback only (before the page's scripts load); normally submitted manually below.
      action={formAction}
      // Submit manually so the form keeps what was typed when the server reports a mistake.
      onSubmit={(e) => {
        e.preventDefault();
        if (readOnly) return;
        const fd = new FormData(e.currentTarget);
        // Photos chosen in the photo manager travel with the form.
        for (const p of newPhotos) fd.append("newImages", p.file);
        fd.set("newImagesAlt", JSON.stringify(newPhotos.map((p) => p.alt)));
        for (const im of images) if (im.replacement && !im.remove) fd.append(`replace-${im.id}`, im.replacement.file);
        startTransition(() => formAction(fd));
      }}
      className="mt-6"
      noValidate
    >
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="variantsJson" value={JSON.stringify(variants.map(({ key: _k, ...v }) => v))} />
      <input type="hidden" name="specsJson" value={JSON.stringify(specs.filter((s) => s.label.trim() || s.value.trim()).map(({ key: _k, ...s }) => s))} />
      <input type="hidden" name="imagesJson" value={JSON.stringify(images.map((im, i) => ({ id: im.id, alt: im.alt, sortOrder: i, remove: im.remove })))} />

      <div className="mb-6 empty:hidden"><FormMessage state={state} /></div>

      <fieldset disabled={readOnly || pending} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {/* Basics */}
          <section className="panel space-y-4 p-6">
            <h2 className="text-2xl">Basic details</h2>
            <div>
              <Label name="name">Product name *</Label>
              <input {...field("name")} defaultValue={initial.name} required maxLength={160} className="input" />
              <ErrorText name="name" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label name="sku">SKU (stock code) *</Label>
                <input {...field("sku")} defaultValue={initial.sku} required maxLength={60} className="input" />
                <ErrorText name="sku" />
              </div>
              <div>
                <Label name="slug">Web address</Label>
                <input {...field("slug")} defaultValue={initial.slug} maxLength={120} className="input" placeholder="Made from the name if left empty" />
                <p className="field-hint">/product/<em>this-part</em></p>
                <ErrorText name="slug" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label name="categoryId">Category *</Label>
                <select {...field("categoryId")} defaultValue={initial.categoryId} required className="input">
                  <option value="">Choose…</option>
                  {categories.map((c) => (
                    <optgroup key={c.id} label={c.name}>
                      <option value={c.id}>{c.name} (general)</option>
                      {c.children.map((ch) => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
                    </optgroup>
                  ))}
                </select>
                <ErrorText name="categoryId" />
              </div>
              <div>
                <Label name="brandId">Brand</Label>
                <select {...field("brandId")} defaultValue={initial.brandId} className="input">
                  <option value="">No brand</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label name="shortDescription">Short description</Label>
              <input {...field("shortDescription")} defaultValue={initial.shortDescription} maxLength={300} className="input" />
              <p className="field-hint">One sentence shown under the product name.</p>
              <ErrorText name="shortDescription" />
            </div>
            <div>
              <Label name="description">Full description</Label>
              <textarea {...field("description")} defaultValue={initial.description} rows={7} className="input" />
              <p className="field-hint">Leave a blank line between paragraphs. Describe only what you can confirm about the product.</p>
              <ErrorText name="description" />
            </div>
          </section>

          {/* Pricing */}
          <section className="panel space-y-4 p-6">
            <h2 className="text-2xl">Price and tax</h2>
            <div role="radiogroup" aria-label="How is this product sold?" className="flex flex-wrap gap-3">
              {[
                ["fixed", "Fixed price, can be bought online"],
                ["quote", "Price on request (quotation only)"],
              ].map(([v, label]) => (
                <label key={v} className="flex items-center gap-2 rounded-md border border-ivory-deep px-3 py-2 text-sm has-[:checked]:border-forest has-[:checked]:bg-forest/5">
                  <input type="radio" name="priceType" value={v} checked={priceType === v} onChange={() => setPriceType(v as "fixed" | "quote")} />
                  {label}
                </label>
              ))}
            </div>
            <div className={`grid gap-4 sm:grid-cols-3 ${priceType === "quote" ? "hidden" : ""}`}>
              <div>
                <Label name="price">Regular price (₹) *</Label>
                <input {...field("price")} defaultValue={initial.price} inputMode="decimal" className="input" />
                <ErrorText name="price" />
              </div>
              <div>
                <Label name="salePrice">Sale price (₹)</Label>
                <input {...field("salePrice")} defaultValue={initial.salePrice} inputMode="decimal" className="input" />
                <ErrorText name="salePrice" />
              </div>
              <div>
                <Label name="unit">Price per</Label>
                <select {...field("unit")} defaultValue={initial.unit} className="input">
                  {units.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label name="gstRate">GST rate</Label>
                <select {...field("gstRate")} defaultValue={initial.gstRate} className="input">
                  {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
                </select>
              </div>
              <div>
                <Label name="hsnCode">HSN code</Label>
                <input {...field("hsnCode")} defaultValue={initial.hsnCode} inputMode="numeric" maxLength={12} className="input" />
                <ErrorText name="hsnCode" />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" name="priceIncludesTax" defaultChecked={initial.priceIncludesTax} /> Price includes GST
              </label>
            </div>
            <p className="field-hint">Confirm GST rates and HSN codes with your accountant.</p>
          </section>

          {/* Options */}
          <section className="panel p-6">
            <h2 className="text-2xl">Options</h2>
            <p className="field-hint">Add options when customers choose a colour, size or finish. Each option has its own SKU and stock. Leave its price empty to use the product price.</p>
            {variants.length > 0 && (
              <ul className="mt-4 space-y-3">
                {variants.map((v, i) => {
                  const set = (patch: Partial<VariantRow>) => setVariants((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                  const n = i + 1;
                  const box = (label: string, aria: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
                    <div>
                      <label htmlFor={`${uid}-o${v.key}-${aria}`} className="field-label" aria-hidden="true">{label}</label>
                      <input id={`${uid}-o${v.key}-${aria}`} aria-label={`Option ${n} ${aria}`} className="input" {...props} />
                    </div>
                  );
                  return (
                    <li key={v.key} className="rounded-md border border-ivory-deep p-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-stone">Option {n}</p>
                        <button type="button" onClick={() => setVariants((list) => list.filter((_, j) => j !== i))} className="inline-flex min-h-9 items-center gap-1.5 rounded px-2 text-sm font-semibold text-red-800 hover:bg-red-50" aria-label={`Remove option ${n}`}>
                          <Trash2 className="size-4" aria-hidden="true" /> Remove
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {box("Name *", "name", { value: v.name, onChange: (e) => set({ name: e.target.value }) })}
                        {box("SKU *", "SKU", { value: v.sku, onChange: (e) => set({ sku: e.target.value }) })}
                        {box("Colour", "colour", { value: v.colour, onChange: (e) => set({ colour: e.target.value }) })}
                        {box("Size", "size", { value: v.size, onChange: (e) => set({ size: e.target.value }) })}
                        {box("Price (₹)", "price", { inputMode: "decimal", value: v.price, onChange: (e) => set({ price: e.target.value }) })}
                        {box("Sale price (₹)", "sale price", { inputMode: "decimal", value: v.salePrice, onChange: (e) => set({ salePrice: e.target.value }) })}
                        {box("Stock", "stock", { type: "number", min: 0, value: v.stock, onFocus: (e) => e.target.select(), onChange: (e) => set({ stock: Math.max(0, Number(e.target.value) || 0) }) })}
                        <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
                          <input aria-label={`Option ${n} active`} type="checkbox" checked={v.isActive} onChange={(e) => set({ isActive: e.target.checked })} className="size-4 accent-forest" /> Can be bought
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm mt-4"
              onClick={() => setVariants((list) => [...list, withKey({ name: "", sku: "", colour: "", size: "", price: "", salePrice: "", stock: 0, isActive: true })])}
            >
              <Plus className="size-4" aria-hidden="true" /> Add option
            </button>
          </section>

          {/* Details and specifications */}
          <section className="panel space-y-4 p-6">
            <h2 className="text-2xl">Product details</h2>
            <p className="field-hint">Fill in only what you can confirm. Empty fields are not shown to customers.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["material", "Material", 80],
                ["colour", "Colour", 60],
                ["dimensions", "Dimensions", 120],
                ["size", "Size", 80],
                ["thickness", "Thickness", 40],
              ] as const).map(([name, label, max]) => (
                <div key={name}>
                  <Label name={name}>{label}</Label>
                  <input {...field(name)} defaultValue={initial[name]} maxLength={max} className="input" />
                  <ErrorText name={name} />
                </div>
              ))}
            </div>
            <div>
              <Label name="warranty">Warranty</Label>
              <textarea {...field("warranty")} defaultValue={initial.warranty} rows={2} maxLength={500} className="input" />
              <p className="field-hint">Only enter warranty terms the manufacturer or your business actually provides.</p>
            </div>
            <div>
              <Label name="deliveryInfo">Delivery information</Label>
              <textarea {...field("deliveryInfo")} defaultValue={initial.deliveryInfo} rows={2} maxLength={500} className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="installationAvailable" defaultChecked={initial.installationAvailable} /> Installation available
            </label>

            <h3 className="pt-2 font-sans text-base font-semibold">More specifications</h3>
            <ul className="space-y-2">
              {specs.map((s, i) => {
                const set = (patch: Partial<typeof s>) => setSpecs((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                return (
                  <li key={s.key} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                    <input aria-label={`Specification ${i + 1} label`} placeholder="e.g. Seat height" value={s.label} onChange={(e) => set({ label: e.target.value })} className="input" />
                    <input aria-label={`Specification ${i + 1} value`} placeholder="e.g. 45 cm" value={s.value} onChange={(e) => set({ value: e.target.value })} className="input" />
                    <button type="button" onClick={() => setSpecs((list) => list.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded text-stone hover:bg-red-50 hover:text-red-800" aria-label={`Remove specification ${i + 1}`}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSpecs((list) => [...list, withKey({ label: "", value: "" })])}>
              <Plus className="size-4" aria-hidden="true" /> Add specification
            </button>
          </section>

          {/* Photos */}
          <PhotoEditor images={images} setImages={setImages} newPhotos={newPhotos} setNewPhotos={setNewPhotos} serverError={err.newImages} disabled={readOnly || pending} />

          {/* SEO */}
          <section className="panel space-y-4 p-6">
            <h2 className="text-2xl">Search engine listing</h2>
            <div>
              <Label name="seoTitle">Page title</Label>
              <input {...field("seoTitle")} defaultValue={initial.seoTitle} maxLength={70} className="input" placeholder="Uses the product name if empty" />
              <ErrorText name="seoTitle" />
            </div>
            <div>
              <Label name="seoDescription">Meta description</Label>
              <textarea {...field("seoDescription")} defaultValue={initial.seoDescription} maxLength={170} rows={2} className="input" placeholder="Uses the short description if empty" />
              <ErrorText name="seoDescription" />
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <section className="panel space-y-3 p-6">
            <h2 className="text-2xl">Visibility</h2>
            {initial.isDemo && <p className="rounded bg-ivory p-2 text-xs">This is a made-up demo product. Customers can’t see or buy it. Add your real products with “Add product”.</p>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" defaultChecked={initial.isPublished} /> Show in the shop</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFeatured" defaultChecked={initial.isFeatured} /> Feature on the homepage</label>
            <div>
              <Label name="sortOrder">Sort order</Label>
              <input {...field("sortOrder")} type="number" defaultValue={initial.sortOrder} className="input" />
              <p className="field-hint">Lower numbers appear first in “Featured” sorting.</p>
            </div>
          </section>

          <section className={`panel space-y-3 p-6 ${priceType === "quote" ? "hidden" : ""}`}>
            <h2 className="text-2xl">Stock</h2>
            <div>
              <Label name="stock">Quantity in stock</Label>
              <input {...field("stock")} type="number" min={0} defaultValue={initial.stock} className="input" disabled={variants.length > 0} />
              <input type="hidden" name="stockLoaded" value={initial.stock} />
              {variants.length > 0 && <p className="field-hint">Set stock on each option above. The total is calculated for you.</p>}
              {variants.length > 0 && <input type="hidden" name="stock" value={0} />}
              <ErrorText name="stock" />
            </div>
            <div>
              <Label name="lowStockThreshold">Low-stock alert at</Label>
              <input {...field("lowStockThreshold")} type="number" min={0} defaultValue={initial.lowStockThreshold} className="input" />
            </div>
          </section>

          {!readOnly && (
            <button type="submit" className="btn btn-primary w-full">{pending ? "Saving…" : initial.id ? "Save changes" : "Create product"}</button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
