import { siteAddress } from "@/lib/site-address";
import type { SiteSettings } from "@/lib/settings";

type Place = Pick<SiteSettings, "city">;

/** " in Kolkata" when the shop's city is filled in, unless the text already names the city. */
export const inCity = (s: Place, text = "") => (s.city && !text.toLowerCase().includes(s.city.toLowerCase()) ? ` in ${s.city}` : "");
export const withCity = (text: string, s: Place) => text + inCity(s, text);

/** The business in the form search engines read (schema.org). Only facts from Admin > Settings; empty ones are left out. */
export function businessData(s: SiteSettings, services: { name: string; slug: string; summary: string | null }[], ranges: { title: string }[] = []) {
  const site = siteAddress();
  const social = [s.socialFacebook, s.socialInstagram, s.socialYoutube, s.socialLinkedin].filter(Boolean);
  const address = {
    ...(s.addressLine ? { streetAddress: s.addressLine } : {}), ...(s.city ? { addressLocality: s.city } : {}),
    ...(s.state ? { addressRegion: s.state } : {}), ...(s.pincode ? { postalCode: s.pincode } : {}),
  };
  return {
    "@context": "https://schema.org",
    "@type": "HomeGoodsStore",
    "@id": `${site}/#business`,
    name: s.brandName,
    url: site,
    ...(s.phone ? { telephone: s.phone } : {}),
    ...(s.email ? { email: s.email } : {}),
    ...(s.logoUrl ? { logo: new URL(s.logoUrl, site).href, image: new URL(s.logoUrl, site).href } : {}),
    ...(Object.keys(address).length ? { address: { "@type": "PostalAddress", ...address, addressCountry: "IN" } } : {}),
    ...(s.city ? { areaServed: { "@type": "City", name: s.city } } : {}),
    ...(ranges.length ? { knowsAbout: ranges.map((r) => r.title) } : {}),
    ...(social.length ? { sameAs: social } : {}),
    ...(services.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Services",
            itemListElement: services.map((x) => ({
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: x.name, url: `${site}/services/${x.slug}`, ...(x.summary ? { description: x.summary } : {}) },
            })),
          },
        }
      : {}),
  };
}

/** One service category, linked to the business above. */
export const serviceData = (s: SiteSettings, x: { name: string; slug: string; summary: string | null; services: { name: string }[] }) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name: x.name,
  url: `${siteAddress()}/services/${x.slug}`,
  ...(x.summary ? { description: x.summary } : {}),
  provider: { "@type": "HomeGoodsStore", "@id": `${siteAddress()}/#business`, name: s.brandName },
  ...(s.city ? { areaServed: { "@type": "City", name: s.city } } : {}),
  ...(x.services.length ? { hasOfferCatalog: { "@type": "OfferCatalog", name: x.name, itemListElement: x.services.map((i) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: i.name } })) } } : {}),
});

/** The path shown above a page title, for search results. */
export const breadcrumbData = (trail: { label: string; href?: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: siteAddress() + c.href } : {}) })),
});
