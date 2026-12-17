import type { Metadata } from "next";
import { pageMeta } from "@/lib/content";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductListing } from "@/components/shop/ProductListing";
import { productCategoryIcon, fallbackIcon } from "@/components/home/categoryIcons";
import { getCategoryTree } from "@/lib/navigation";
import { listProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";

export const generateMetadata = (): Promise<Metadata> => pageMeta("shop");

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ShopPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const [categories, result] = await Promise.all([getCategoryTree(), listProducts({}, filters)]);

  return (
    <>
      <PageHeader
        title="Shop products"
        intro="Furniture, flooring and interior products for homes, offices, hotels and commercial spaces."
        crumbs={[{ label: "Shop Products" }]}
      />

      <nav aria-label="Product categories" className="border-b border-ivory-deep bg-white">
        <ul className="container-site flex gap-2 overflow-x-auto py-4 [scrollbar-width:thin]">
          {categories.map((c) => {
            const Icon = productCategoryIcon[c.slug] ?? fallbackIcon;
            return (
              <li key={c.slug} className="shrink-0">
                <Link href={`/shop/${c.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-ivory-deep px-4 text-[0.92rem] hover:border-forest hover:text-forest">
                  <Icon className="size-4 text-gold" strokeWidth={1.6} aria-hidden="true" />
                  {c.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="container-site py-10">
        <ProductListing basePath="/shop" filters={filters} result={result} />
      </div>
    </>
  );
}
