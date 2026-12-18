import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductListing } from "@/components/shop/ProductListing";
import { db } from "@/lib/db";
import { listProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Searches products (name, SKU, description, material, brand, category), services and categories. */
export default async function SearchPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const q = filters.q;

  const [result, services, categories] = q
    ? await Promise.all([
        listProducts({ q }, filters),
        db.service.findMany({
          where: { isActive: true, name: { contains: q, mode: "insensitive" as const } },
          select: { name: true, slug: true, category: { select: { name: true, slug: true } } },
          orderBy: { name: "asc" },
          take: 12,
        }),
        db.category.findMany({
          where: { isActive: true, name: { contains: q, mode: "insensitive" as const } },
          select: { name: true, slug: true },
          orderBy: { name: "asc" },
          take: 12,
        }),
      ])
    : [null, [], []];

  return (
    <>
      <PageHeader title={q ? `Results for “${q}”` : "Search"} crumbs={[{ label: "Search" }]} />
      <div className="container-site py-10">
        <form action="/search" role="search" className="relative max-w-xl">
          <label htmlFor="search-page-q" className="sr-only">Search products and services</label>
          <input
            id="search-page-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search flooring, blinds, sofas…"
            className="h-12 w-full rounded-full border border-ivory-deep bg-white pl-5 pr-14 outline-none focus:border-forest"
          />
          <button type="submit" className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-forest text-white" aria-label="Search">
            <Search className="size-4" aria-hidden="true" />
          </button>
        </form>

        {(services.length > 0 || categories.length > 0) && (
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {services.length > 0 && (
              <section aria-labelledby="svc-results">
                <h2 id="svc-results" className="text-2xl">Matching services</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {services.map((s) => (
                    <li key={s.slug}>
                      <Link href={`/services/${s.category.slug}#${s.slug}`} className="inline-flex min-h-10 items-center rounded-pill border border-ivory-deep bg-white px-4 text-sm hover:border-forest hover:text-forest">
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {categories.length > 0 && (
              <section aria-labelledby="cat-results">
                <h2 id="cat-results" className="text-2xl">Matching categories</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/shop/${c.slug}`} className="inline-flex min-h-10 items-center rounded-pill border border-ivory-deep bg-white px-4 text-sm hover:border-forest hover:text-forest">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {result && (
          <section aria-labelledby="prod-results" className="mt-12">
            <h2 id="prod-results" className="mb-6 text-3xl">Products</h2>
            <ProductListing basePath="/search" filters={filters} result={result} />
          </section>
        )}

        {!q && <p className="mt-6 text-stone">Type a product, material or service, such as “SPC”, “sofa” or “blind installation”.</p>}
      </div>
    </>
  );
}
