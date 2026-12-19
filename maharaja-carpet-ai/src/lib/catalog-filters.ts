/**
 * Reading and writing shop filters in the page address (?sort=price-asc&brand=x...),
 * so every filtered view can be bookmarked, shared and indexed.
 * Pure functions: safe to use on the server and in tests.
 */

export const SORTS = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  name: "Name: A to Z",
} as const;
export type SortKey = keyof typeof SORTS;

export const PAGE_SIZE = 12;

export type CatalogFilters = {
  q: string;
  /** sub-category slug inside the current listing */
  cat: string;
  brands: string[];
  materials: string[];
  colours: string[];
  /** rupees */
  min: number | null;
  max: number | null;
  install: boolean;
  inStock: boolean;
  sort: SortKey;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : [])
    .flatMap((s) => s.split(","))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
const num = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return Number.isFinite(n) && n >= 0 && one(v) !== "" ? Math.floor(n) : null;
};

export function parseFilters(params: Params): CatalogFilters {
  const sort = one(params.sort);
  const page = num(params.page);
  return {
    q: one(params.q).trim().slice(0, 80),
    cat: one(params.cat).slice(0, 120),
    brands: many(params.brand),
    materials: many(params.material),
    colours: many(params.colour),
    min: num(params.min),
    max: num(params.max),
    install: one(params.install) === "1",
    inStock: one(params.stock) === "1",
    sort: sort in SORTS ? (sort as SortKey) : "featured",
    page: page && page > 0 ? Math.min(page, 500) : 1,
  };
}

/** Builds a query string from filters, leaving out defaults. `changes` overrides individual values. */
export function filtersToQuery(f: CatalogFilters, changes: Partial<CatalogFilters> = {}) {
  const m = { ...f, ...changes };
  const p = new URLSearchParams();
  if (m.q) p.set("q", m.q);
  if (m.cat) p.set("cat", m.cat);
  if (m.brands.length) p.set("brand", m.brands.join(","));
  if (m.materials.length) p.set("material", m.materials.join(","));
  if (m.colours.length) p.set("colour", m.colours.join(","));
  if (m.min != null) p.set("min", String(m.min));
  if (m.max != null) p.set("max", String(m.max));
  if (m.install) p.set("install", "1");
  if (m.inStock) p.set("stock", "1");
  if (m.sort !== "featured") p.set("sort", m.sort);
  if (m.page > 1) p.set("page", String(m.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function activeFilterCount(f: CatalogFilters) {
  return (
    (f.cat ? 1 : 0) +
    f.brands.length +
    f.materials.length +
    f.colours.length +
    (f.min != null ? 1 : 0) +
    (f.max != null ? 1 : 0) +
    (f.install ? 1 : 0) +
    (f.inStock ? 1 : 0)
  );
}
