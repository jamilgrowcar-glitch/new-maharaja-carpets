import { siteAddress } from "@/lib/site-address";
import type { MetadataRoute } from "next";

/**
 * /robots.txt. Private areas are not crawled. When listing is switched off in Admin > SEO, every page
 * carries a "noindex" tag; crawling stays open so search engines can read that tag.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteAddress();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/cart", "/checkout", "/wishlist", "/api/"] },
    sitemap: `${base}/sitemap.xml`,
  };
}