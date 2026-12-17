import type { Metadata, Viewport } from "next";
import { siteAddress } from "@/lib/site-address";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { getSiteSettings, homeTitle } from "@/lib/settings";
import "./globals.css";

// Headings: an elegant high-contrast serif. Body: a clear modern sans-serif.
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return {
    metadataBase: new URL(siteAddress()),
    title: { default: homeTitle(s), template: `%s | ${s.brandName}` },
    applicationName: s.brandName,
    openGraph: { siteName: s.brandName },
    description: s.defaultMetaDescription || "Premium flooring, blinds, carpets, interiors, furniture and cleaning for homes and businesses across India.",
    // Admin > SEO can ask search engines to stay away (for example while the site is being tested).
    ...(s.allowIndexing ? {} : { robots: { index: false, follow: false } }),
    ...(s.googleVerification ? { verification: { google: s.googleVerification } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#1f392a" };

// Pages read live data (settings, products, cart) from the database on each request.
export const dynamic = "force-dynamic";

/** Outer shell shared by the public website ((site) folder) and the admin dashboard (admin folder). */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${cormorant.variable} ${manrope.variable}`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
