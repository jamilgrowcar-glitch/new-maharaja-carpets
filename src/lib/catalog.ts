import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE, type CatalogFilters } from "@/lib/catalog-filters";
import { FOR_SALE } from "@/lib/for-sale";

/** Fields every product card needs. */
export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  unit: true,
  priceType: true,
  pricePaise: true,
  salePricePaise: true,
  displayPricePaise: true,
  stock: true,
  isDemo: true,
  installationAvailable: true,
  brand: { select: { name: true } },
  category: { select: { name: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 2, select: { url: true, alt: true } },
  variants: { where: { isActive: true }, select: { stock: true, colour: true } },
} satisfies Prisma.ProductSelect;

export type ProductCardData = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

/** A category's id plus the ids of all categories beneath it. */
export const categoryWithDescendants = cache(async (categoryId: number) => {
  const all = await db.category.findMany({ where: { isActive: true }, select: { id: true, parentId: true } });
  const ids = new Set([categoryId]);
  let added = true;
  while (added) {
    added = false;
    for (const c of all) {
      if (c.parentId != null && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        added = true;
      }
    }
  }
  return [...ids];
});

/** Base condition for products in a listing (before user filters). */
export async function scopeWhere(scope: { categoryIds?: number[]; q?: string }): Promise<Prisma.ProductWhereInput> {
  const and: Prisma.ProductWhereInput[] = [{ ...FOR_SALE }];
  if (scope.categoryIds) and.push({ categoryId: { in: scope.categoryIds } });
  if (scope.q) {
    const words = scope.q.split(/\s+/).filter((w) => w.length > 1).slice(0, 6);
    for (const w of words) {
      and.push({
        OR: [
          { name: { contains: w, mode: "insensitive" as const } },
          { sku: { contains: w, mode: "insensitive" as const } },
          { shortDescription: { contains: w, mode: "insensitive" as const } },
          { material: { contains: w, mode: "insensitive" as const } },
          { category: { name: { contains: w, mode: "insensitive" as const } } },
          { brand: { name: { contains: w, mode: "insensitive" as const } } },
        ],
      });
    }
  }
  return { AND: and };
}

function filterWhere(f: CatalogFilters, catIds: number[] | null): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [];
  if (catIds) and.push({ categoryId: { in: catIds } });
  if (f.brands.length) and.push({ brand: { slug: { in: f.brands } } });
  if (f.materials.length) and.push({ material: { in: f.materials } });
  if (f.colours.length) and.push({ OR: [{ colour: { in: f.colours } }, { variants: { some: { isActive: true, colour: { in: f.colours } } } }] });
  if (f.min != null) and.push({ displayPricePaise: { gte: f.min * 100 } });
  if (f.max != null) and.push({ displayPricePaise: { lte: f.max * 100 } });
  if (f.install) and.push({ installationAvailable: true });
  if (f.inStock) and.push({ OR: [{ stock: { gt: 0 } }, { variants: { some: { isActive: true, stock: { gt: 0 } } } }, { priceType: "quote" }] });
  return { AND: and };
}

const orderBy: Record<CatalogFilters["sort"], Prisma.ProductOrderByWithRelationInput[]> = {
  // Featured products first, each in the order of its main category (flooring, blinds, carpets ... furniture).
  featured: [{ isFeatured: "desc" }, { category: { parent: { sortOrder: "asc" } } }, { sortOrder: "asc" }, { createdAt: "desc" }],
  newest: [{ createdAt: "desc" }],
  "price-asc": [{ displayPricePaise: { sort: "asc", nulls: "last" } }, { name: "asc" }],
  "price-desc": [{ displayPricePaise: { sort: "desc", nulls: "last" } }, { name: "asc" }],
  name: [{ name: "asc" }],
};

/**
 * Products for a listing page, with the options available for filtering.
 * Facet options come from the whole scope (not the filtered result), so choices don't vanish while filtering.
 */
export async function listProducts(scope: { categoryIds?: number[]; q?: string }, f: CatalogFilters) {
  const base = await scopeWhere(scope);

  let catIds: number[] | null = null;
  if (f.cat) {
    const sub = await db.category.findUnique({ where: { slug: f.cat }, select: { id: true } });
    catIds = sub ? await categoryWithDescendants(sub.id) : [-1];
  }

  const where: Prisma.ProductWhereInput = { AND: [base, filterWhere(f, catIds)] };

  const [total, products, facetRows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: orderBy[f.sort],
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: cardSelect,
    }),
    db.product.findMany({
      where: base,
      select: {
        material: true,
        colour: true,
        displayPricePaise: true,
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        variants: { where: { isActive: true }, select: { colour: true } },
      },
    }),
  ]);

  const count = <K extends string>(keys: K[]) => {
    const m = new Map<K, number>();
    keys.forEach((k) => k && m.set(k, (m.get(k) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  const brandMap = new Map<string, { name: string; count: number }>();
  const catMap = new Map<string, { name: string; count: number }>();
  for (const r of facetRows) {
    if (r.brand) brandMap.set(r.brand.slug, { name: r.brand.name, count: (brandMap.get(r.brand.slug)?.count ?? 0) + 1 });
    catMap.set(r.category.slug, { name: r.category.name, count: (catMap.get(r.category.slug)?.count ?? 0) + 1 });
  }
  const prices = facetRows.map((r) => r.displayPricePaise).filter((p): p is number => p != null);

  return {
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    products,
    facets: {
      categories: [...catMap.entries()].map(([slug, v]) => ({ slug, ...v })).sort((a, b) => a.name.localeCompare(b.name)),
      brands: [...brandMap.entries()].map(([slug, v]) => ({ slug, ...v })).sort((a, b) => a.name.localeCompare(b.name)),
      materials: count(facetRows.map((r) => r.material)),
      colours: count(facetRows.flatMap((r) => [...new Set([r.colour, ...r.variants.map((v) => v.colour)].filter(Boolean))])),
      priceRange: prices.length ? { min: Math.floor(Math.min(...prices) / 100), max: Math.ceil(Math.max(...prices) / 100) } : null,
    },
  };
}

export type ListingResult = Awaited<ReturnType<typeof listProducts>>;

export const getProductBySlug = cache(async (slug: string) =>
  db.product.findFirst({
    where: { slug, ...FOR_SALE },
    include: {
      brand: true,
      category: { include: { parent: { select: { name: true, slug: true } } } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      specs: { orderBy: { sortOrder: "asc" } },
    },
  }),
);

export async function relatedProducts(productId: number, categoryId: number, take = 4) {
  const sameCategory = await db.product.findMany({
    where: { ...FOR_SALE, categoryId, id: { not: productId } },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take,
    select: cardSelect,
  });
  if (sameCategory.length >= take) return sameCategory;
  // top up from sibling categories
  const cat = await db.category.findUnique({ where: { id: categoryId }, select: { parentId: true } });
  if (!cat?.parentId) return sameCategory;
  const siblings = await categoryWithDescendants(cat.parentId);
  const more = await db.product.findMany({
    where: { ...FOR_SALE, categoryId: { in: siblings }, id: { notIn: [productId, ...sameCategory.map((p) => p.id)] } },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: take - sameCategory.length,
    select: cardSelect,
  });
  return [...sameCategory, ...more];
}

/** Products for a homepage rail: from the given top-level category slugs. */
export async function productsForCategories(slugs: string[], take = 4) {
  const tops = await db.category.findMany({ where: { slug: { in: slugs } }, select: { id: true } });
  const ids = (await Promise.all(tops.map((t) => categoryWithDescendants(t.id)))).flat();
  return db.product.findMany({
    where: { ...FOR_SALE, categoryId: { in: ids } },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    take,
    select: cardSelect,
  });
}

export function inStock(p: { stock: number; priceType: string; variants: { stock: number }[] }) {
  if (p.priceType === "quote") return true;
  return p.variants.length ? p.variants.some((v) => v.stock > 0) : p.stock > 0;
}
