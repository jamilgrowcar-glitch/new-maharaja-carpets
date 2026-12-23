"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import type { CatalogFilters } from "@/lib/catalog-filters";
import { filtersToQuery } from "@/lib/catalog-filters";

type Facet = { slug: string; name: string; count: number };
type Facets = {
  categories: Facet[];
  brands: Facet[];
  materials: [string, number][];
  colours: [string, number][];
  priceRange: { min: number; max: number } | null;
};

/**
 * Filter sidebar (drawer on phones). It is a normal form: ticking a box updates the
 * page address straight away, and without JavaScript the "Apply" button does the same.
 */
export function FilterPanel({ filters, facets, showCategories }: { filters: CatalogFilters; facets: Facets; showCategories: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);

  const apply = () => {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const list = (k: string) => data.getAll(k).map(String);
    const n = (k: string) => {
      const v = String(data.get(k) ?? "").trim();
      return v === "" || Number.isNaN(Number(v)) ? null : Math.max(0, Math.floor(Number(v)));
    };
    const next: CatalogFilters = {
      ...filters,
      cat: String(data.get("cat") ?? ""),
      brands: list("brand"),
      materials: list("material"),
      colours: list("colour"),
      min: n("min"),
      max: n("max"),
      install: data.get("install") === "1",
      inStock: data.get("stock") === "1",
      page: 1,
    };
    router.push(`${pathname}${filtersToQuery(next)}`, { scroll: false });
  };

  /** Prices apply when the visitor leaves the pair of boxes, not between them: reloading the list
      after the first box would wipe what is being typed in the second. */
  const leavePrice = (e: React.FocusEvent<HTMLInputElement>) => {
    const to = e.relatedTarget as HTMLElement | null;
    if (to?.id === "f-min" || to?.id === "f-max") return;
    const now = (id: string) => (formRef.current?.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "").trim();
    if (now("f-min") === String(filters.min ?? "") && now("f-max") === String(filters.max ?? "")) return;
    apply();
  };
  const box = "size-4 rounded border-ivory-deep accent-[var(--color-forest)]";
  const group = "border-b border-ivory-deep py-5";
  const legend = "mb-3 text-sm font-semibold text-forest-deep";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline lg:hidden" aria-expanded={open} aria-controls="filters">
        <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
      </button>

      <div className={`fixed inset-0 z-50 bg-forest-deep/50 lg:hidden ${open ? "" : "hidden"}`} onClick={() => setOpen(false)} aria-hidden="true" />

      <div
        id="filters"
        className={`${open ? "fixed inset-y-0 left-0 z-50 w-[min(22rem,90vw)] overflow-y-auto bg-ivory px-5 pb-24 shadow-2xl" : "hidden"} lg:static lg:block lg:w-auto lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none`}
      >
        <div className="flex items-center justify-between py-4 lg:hidden">
          <span className="font-display text-2xl font-semibold text-forest-deep">Filters</span>
          <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-ivory-deep" aria-label="Close filters">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <form
          // re-create the form whenever filters change elsewhere (e.g. "Clear"), so the ticks stay in sync
          key={filtersToQuery(filters)}
          ref={formRef}
          method="get"
          action={pathname}
          onChange={(e) => {
            // number inputs apply when the visitor leaves the field, everything else immediately
            if ((e.target as unknown as HTMLInputElement).type !== "number") apply();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            apply();
            setOpen(false);
          }}
        >
          {filters.q && <input type="hidden" name="q" value={filters.q} />}
          {filters.sort !== "featured" && <input type="hidden" name="sort" value={filters.sort} />}

          {showCategories && facets.categories.length > 1 && (
            <fieldset className={group}>
              <legend className={legend}>Category</legend>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                <label className="flex items-center gap-2.5 text-[0.92rem]">
                  <input type="radio" name="cat" value="" defaultChecked={!filters.cat} className={box} /> All
                </label>
                {facets.categories.map((c) => (
                  <label key={c.slug} className="flex items-center gap-2.5 text-[0.92rem]">
                    <input type="radio" name="cat" value={c.slug} defaultChecked={filters.cat === c.slug} className={box} />
                    <span className="flex-1">{c.name}</span>
                    <span className="text-xs text-stone">{c.count}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {facets.priceRange && (
            <fieldset className={group}>
              <legend className={legend}>Price (₹)</legend>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="f-min">Minimum price in rupees</label>
                <input id="f-min" name="min" type="number" min={0} inputMode="numeric" placeholder={String(facets.priceRange.min)} defaultValue={filters.min ?? ""} onBlur={leavePrice}
                  className="h-10 w-full rounded border border-ivory-deep bg-white px-3 text-sm" />
                <span className="text-stone" aria-hidden="true">to</span>
                <label className="sr-only" htmlFor="f-max">Maximum price in rupees</label>
                <input id="f-max" name="max" type="number" min={0} inputMode="numeric" placeholder={String(facets.priceRange.max)} defaultValue={filters.max ?? ""} onBlur={leavePrice}
                  className="h-10 w-full rounded border border-ivory-deep bg-white px-3 text-sm" />
              </div>
              <p className="mt-2 text-xs text-stone">Area-priced items are compared by their per-unit price.</p>
            </fieldset>
          )}

          <fieldset className={group}>
            <legend className={legend}>Availability</legend>
            <label className="flex items-center gap-2.5 text-[0.92rem]">
              <input type="checkbox" name="stock" value="1" defaultChecked={filters.inStock} className={box} /> In stock
            </label>
            <label className="mt-2 flex items-center gap-2.5 text-[0.92rem]">
              <input type="checkbox" name="install" value="1" defaultChecked={filters.install} className={box} /> Installation available
            </label>
          </fieldset>

          {facets.brands.length > 1 && (
            <fieldset className={group}>
              <legend className={legend}>Brand</legend>
              <div className="space-y-2">
                {facets.brands.map((b) => (
                  <label key={b.slug} className="flex items-center gap-2.5 text-[0.92rem]">
                    <input type="checkbox" name="brand" value={b.slug} defaultChecked={filters.brands.includes(b.slug)} className={box} />
                    <span className="flex-1">{b.name}</span>
                    <span className="text-xs text-stone">{b.count}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {facets.materials.length > 1 && (
            <fieldset className={group}>
              <legend className={legend}>Material</legend>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {facets.materials.map(([m, n]) => (
                  <label key={m} className="flex items-center gap-2.5 text-[0.92rem]">
                    <input type="checkbox" name="material" value={m} defaultChecked={filters.materials.includes(m)} className={box} />
                    <span className="flex-1">{m}</span>
                    <span className="text-xs text-stone">{n}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {facets.colours.length > 1 && (
            <fieldset className={group}>
              <legend className={legend}>Colour</legend>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {facets.colours.map(([c, n]) => (
                  <label key={c} className="flex items-center gap-2.5 text-[0.92rem]">
                    <input type="checkbox" name="colour" value={c} defaultChecked={filters.colours.includes(c)} className={box} />
                    <span className="flex-1">{c}</span>
                    <span className="text-xs text-stone">{n}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="sticky bottom-0 flex gap-2 bg-ivory py-4 lg:static lg:bg-transparent">
            <button type="submit" className="btn btn-primary flex-1">Apply</button>
            <a href={`${pathname}${filtersToQuery({ ...filters, cat: "", brands: [], materials: [], colours: [], min: null, max: null, install: false, inStock: false, page: 1 })}`} className="btn btn-outline flex-1">
              Clear
            </a>
          </div>
        </form>
      </div>
    </>
  );
}
