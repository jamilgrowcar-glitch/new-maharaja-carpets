import Link from "next/link";
import { PackageOpen, X } from "lucide-react";
import { ProductCard } from "./ProductCard";
import { FilterPanel } from "./FilterPanel";
import { SortSelect } from "./SortSelect";
import type { ListingResult } from "@/lib/catalog";
import { activeFilterCount, filtersToQuery, type CatalogFilters } from "@/lib/catalog-filters";

type Props = {
  basePath: string;
  filters: CatalogFilters;
  result: ListingResult;
  showCategoryFilter?: boolean;
  emptyAction?: React.ReactNode;
};

/** Filters + sort + product grid + pages. Used by the shop, category and search pages. */
export function ProductListing({ basePath, filters, result, showCategoryFilter = true, emptyAction }: Props) {
  const { products, total, pages, facets } = result;
  const href = (changes: Partial<CatalogFilters>) => `${basePath}${filtersToQuery(filters, changes)}`;

  // Removable chips for active filters
  const chips: { label: string; href: string }[] = [];
  if (filters.cat) chips.push({ label: facets.categories.find((c) => c.slug === filters.cat)?.name ?? "Category", href: href({ cat: "", page: 1 }) });
  filters.brands.forEach((b) => chips.push({ label: facets.brands.find((x) => x.slug === b)?.name ?? b, href: href({ brands: filters.brands.filter((x) => x !== b), page: 1 }) }));
  filters.materials.forEach((m) => chips.push({ label: m, href: href({ materials: filters.materials.filter((x) => x !== m), page: 1 }) }));
  filters.colours.forEach((c) => chips.push({ label: c, href: href({ colours: filters.colours.filter((x) => x !== c), page: 1 }) }));
  if (filters.min != null) chips.push({ label: `From ₹${filters.min.toLocaleString("en-IN")}`, href: href({ min: null, page: 1 }) });
  if (filters.max != null) chips.push({ label: `Up to ₹${filters.max.toLocaleString("en-IN")}`, href: href({ max: null, page: 1 }) });
  if (filters.inStock) chips.push({ label: "In stock", href: href({ inStock: false, page: 1 }) });
  if (filters.install) chips.push({ label: "Installation available", href: href({ install: false, page: 1 }) });

  const start = total === 0 ? 0 : (filters.page - 1) * 12 + 1;
  const end = Math.min(filters.page * 12, total);

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-12">
      <aside aria-label="Filters" className="lg:sticky lg:top-40 lg:max-h-[calc(100dvh-11rem)] lg:self-start lg:overflow-y-auto lg:pr-2">
        <FilterPanel filters={filters} facets={facets} showCategories={showCategoryFilter} />
      </aside>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-deep pb-4">
          <p className="text-sm text-stone" aria-live="polite">
            {total === 0 ? "No products found" : `Showing ${start}–${end} of ${total} ${total === 1 ? "product" : "products"}`}
          </p>
          <SortSelect filters={filters} />
        </div>

        {chips.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.label + c.href}>
                <Link href={c.href} scroll={false} className="inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-forest px-3.5 text-sm text-white hover:bg-forest-deep" aria-label={`Remove filter: ${c.label}`}>
                  {c.label} <X className="size-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {activeFilterCount(filters) > 1 && (
              <li>
                <Link href={href({ cat: "", brands: [], materials: [], colours: [], min: null, max: null, inStock: false, install: false, page: 1 })} scroll={false} className="inline-flex min-h-9 items-center px-2 text-sm font-semibold text-forest underline underline-offset-4">
                  Clear all
                </Link>
              </li>
            )}
          </ul>
        )}

        {products.length === 0 ? (
          <div className="mt-8 rounded-card border border-dashed border-gold/60 bg-white px-6 py-14 text-center">
            <PackageOpen className="mx-auto size-10 text-gold" strokeWidth={1.3} aria-hidden="true" />
            <h2 className="mt-4 text-3xl">{activeFilterCount(filters) > 0 ? "No products match" : "Products are being added"}</h2>
            <p className="mx-auto mt-2 max-w-md text-stone">
              {activeFilterCount(filters) > 0 ? "Try removing a filter or widening the price range." : "Tell us what you are looking for and we will send you the current options and a quotation."}
            </p>
            {emptyAction && <div className="mt-6 flex justify-center">{emptyAction}</div>}
          </div>
        ) : (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6">
            {products.map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} priority={i < 3} />
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center justify-center gap-2">
            {filters.page > 1 && <Link href={href({ page: filters.page - 1 })} className="btn btn-outline">Previous</Link>}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={href({ page: n })}
                aria-current={n === filters.page ? "page" : undefined}
                className={`grid size-11 place-items-center rounded-full text-sm font-semibold ${n === filters.page ? "bg-forest text-white" : "hover:bg-ivory-deep"}`}
              >
                {n}
              </Link>
            ))}
            {filters.page < pages && <Link href={href({ page: filters.page + 1 })} className="btn btn-outline">Next</Link>}
          </nav>
        )}
      </div>
    </div>
  );
}
