import type { CategoryTree, ServiceTree } from "@/lib/navigation";
import { collections } from "@/lib/navigation";

export type NavLink = { label: string; href: string };
export type NavColumn = { title: string; href: string; links: NavLink[] };
export type NavItem = {
  key: string;
  label: string;
  href: string;
  /** Present when the item opens a dropdown panel. */
  panel?: { columns: NavColumn[]; viewAll: NavLink };
};

const take = <T,>(list: T[], n: number) => list.slice(0, n);

/** Builds the main navigation from live database categories and services. */
export function buildNav(categories: CategoryTree, services: ServiceTree): NavItem[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));

  const categoryColumn = (slug: string, max: number): NavColumn | null => {
    const c = bySlug.get(slug);
    if (!c) return null;
    return {
      title: c.name,
      href: `/shop/${c.slug}`,
      links: take(c.children, max).map((s) => ({ label: s.name, href: `/shop/${s.slug}` })),
    };
  };

  /** Splits one category's sub-categories into several columns for a wide panel. */
  const splitCategory = (slug: string, perColumn: number): NavColumn[] => {
    const c = bySlug.get(slug);
    if (!c) return [];
    const cols: NavColumn[] = [];
    for (let i = 0; i < c.children.length; i += perColumn) {
      cols.push({
        title: i === 0 ? c.name : "",
        href: `/shop/${c.slug}`,
        links: c.children.slice(i, i + perColumn).map((s) => ({ label: s.name, href: `/shop/${s.slug}` })),
      });
    }
    return cols;
  };

  const collectionColumns = (key: keyof typeof collections) =>
    collections[key].categorySlugs
      .map((slug) => categoryColumn(slug, 7))
      .filter((c): c is NavColumn => c !== null);

  return [
    { key: "home", label: "Home", href: "/" },
    {
      key: "services",
      label: "Our Services",
      href: "/services",
      panel: {
        columns: services.map((sc) => ({
          title: sc.name,
          href: `/services/${sc.slug}`,
          links: take(sc.services, 5).map((s) => ({ label: s.name, href: `/services/${sc.slug}#${s.slug}` })),
        })),
        viewAll: { label: "View all services", href: "/services" },
      },
    },
    {
      key: "shop",
      label: "Shop Products",
      href: "/shop",
      panel: {
        columns: categories.map((c) => ({
          title: c.name,
          href: `/shop/${c.slug}`,
          links: take(c.children, 5).map((s) => ({ label: s.name, href: `/shop/${s.slug}` })),
        })),
        viewAll: { label: "Browse all products", href: "/shop" },
      },
    },
    // The order of the business: flooring, blinds and carpets, then interiors, then furniture.
    {
      key: "flooring",
      label: collections["flooring-carpets"].title,
      href: "/collections/flooring-carpets",
      panel: { columns: collectionColumns("flooring-carpets"), viewAll: { label: "All flooring, blinds and carpets", href: "/collections/flooring-carpets" } },
    },
    {
      key: "interiors",
      label: collections["wallpaper-interiors"].title,
      href: "/collections/wallpaper-interiors",
      panel: { columns: collectionColumns("wallpaper-interiors"), viewAll: { label: "All wallpaper and interiors", href: "/collections/wallpaper-interiors" } },
    },
    {
      key: "office",
      label: "Office Furniture",
      href: "/shop/office-furniture",
      panel: { columns: splitCategory("office-furniture", 6), viewAll: { label: "All office furniture", href: "/shop/office-furniture" } },
    },
    {
      key: "home-furniture",
      label: "Home Furniture",
      href: "/shop/home-furniture",
      panel: { columns: splitCategory("home-furniture", 6), viewAll: { label: "All home furniture", href: "/shop/home-furniture" } },
    },
    { key: "projects", label: "Projects", href: "/projects" },
    { key: "about", label: "About Us", href: "/about" },
    { key: "contact", label: "Contact Us", href: "/contact" },
  ];
}
