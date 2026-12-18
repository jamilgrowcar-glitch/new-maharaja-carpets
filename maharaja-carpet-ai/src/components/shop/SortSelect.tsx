"use client";

import { usePathname, useRouter } from "next/navigation";
import { SORTS, filtersToQuery, type CatalogFilters, type SortKey } from "@/lib/catalog-filters";

/** Sort dropdown. Works without JavaScript through the "Sort" button. */
export function SortSelect({ filters }: { filters: CatalogFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <form method="get" action={pathname} className="flex items-center gap-2">
      <label htmlFor="sort" className="text-sm text-stone">Sort by</label>
      <select
        id="sort"
        name="sort"
        defaultValue={filters.sort}
        key={filters.sort}
        onChange={(e) => router.push(`${pathname}${filtersToQuery(filters, { sort: e.target.value as SortKey, page: 1 })}`, { scroll: false })}
        className="h-10 rounded-pill border border-ivory-deep bg-white pl-4 pr-8 text-sm"
      >
        {Object.entries(SORTS).map(([k, label]) => (
          <option key={k} value={k}>{label}</option>
        ))}
      </select>
      <noscript><button type="submit" className="btn btn-outline">Sort</button></noscript>
    </form>
  );
}
