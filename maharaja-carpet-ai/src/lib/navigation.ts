import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

/**
 * Collections group several top-level product categories under one menu item,
 * e.g. "Flooring, Blinds & Carpets" = Flooring + Curtains & Blinds + Carpets & Rugs + Artificial Grass.
 */
export const collections = {
  "flooring-carpets": {
    title: "Flooring, Blinds & Carpets",
    intro: "Flooring, blinds, curtains, carpets, rugs and artificial grass for homes, offices, hotels and sports spaces, supplied and installed.",
    categorySlugs: ["flooring", "curtains-blinds", "carpets-rugs", "artificial-grass"],
  },
  "wallpaper-interiors": {
    title: "Wallpaper & Interiors",
    intro: "Wallpapers, wall panels and finishing touches, measured and fitted to your space.",
    categorySlugs: ["wallpaper-wall-decor", "more-for-interiors"],
  },
} as const;

export type CollectionKey = keyof typeof collections;

/** Top-level product categories with their sub-categories, for menus and the shop page. */
export const getCategoryTree = cache(async () =>
  db.category.findMany({
    where: { parentId: null, isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      children: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, slug: true },
      },
    },
  }),
);

/** Service categories with their services, for menus and the services page. */
export const getServiceTree = cache(async () =>
  db.serviceCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      division: true,
      summary: true,
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, slug: true, bookingMode: true },
      },
    },
  }),
);

export type CategoryTree = Awaited<ReturnType<typeof getCategoryTree>>;
export type ServiceTree = Awaited<ReturnType<typeof getServiceTree>>;
