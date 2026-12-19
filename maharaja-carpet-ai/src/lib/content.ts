import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { CONTENT_FIELDS, SEO_PAGES, type SeoPage } from "@/lib/content-defs";
import { getSiteSettings } from "@/lib/settings";

/** All changed texts, read once per page request. */
const stored = cache(async () => new Map((await db.siteContent.findMany({ select: { key: true, value: true } })).map((r) => [r.key, r.value])));

/** Returns a function that gives the text for a key: the edited one, or the standard text. */
export async function getContent() {
  const map = await stored();
  return (key: string) => map.get(key) ?? CONTENT_FIELDS[key]?.default ?? "";
}

/** The same texts as visitors read them: {brand} becomes the business name from Admin > Settings. */
export async function getPageText() {
  const [t, s] = await Promise.all([getContent(), getSiteSettings()]);
  return (key: string) => t(key).replaceAll("{brand}", () => s.brandName);
}

export async function getSeoOverrides() {
  const map = await stored();
  return (page: SeoPage) => ({ title: map.get(`seo.${page}.title`) ?? "", description: map.get(`seo.${page}.description`) ?? "" });
}

/** Search title and description for a fixed page, with the admin's changes applied. */
export async function pageMeta(page: SeoPage): Promise<Metadata> {
  const def = SEO_PAGES[page];
  const o = (await getSeoOverrides())(page);
  const title = o.title || def.title;
  const { brandName } = await getSiteSettings();
  const description = (o.description || def.description).replaceAll("{brand}", () => brandName);
  return {
    // An edited title is used exactly as written; the standard one gets "| business name" added by the layout.
    ...(title ? { title: o.title ? { absolute: o.title } : title } : {}),
    description,
    alternates: { canonical: def.path },
    openGraph: { siteName: brandName, ...(title ? { title } : {}), description, url: def.path },
  };
}
