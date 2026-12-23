import type { Metadata } from "next";
import { getPageText, pageMeta } from "@/lib/content";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { RichText } from "@/components/ui/RichText";
import { businessAddress, getSiteSettings } from "@/lib/settings";
import { formatIndianPhone, telHref } from "@/lib/whatsapp";

export const generateMetadata = (): Promise<Metadata> => pageMeta("about");

// The text is edited in Admin > Website content. The standard text makes no unverified claims.
export default async function AboutPage() {
  const s = await getSiteSettings();
  const t = await getPageText();
  const address = businessAddress(s);
  return (
    <>
      <PageHeader title={`About ${s.brandName}`} crumbs={[{ label: "About Us" }]} />
      <div className="container-site grid gap-12 py-14 lg:grid-cols-[1.3fr_1fr]">
        <RichText className="measure text-lg" text={t("about.body")} />
        <aside className="self-start rounded-card bg-white p-8">
          <h2 className="text-2xl">What we do</h2>
          <ul className="mt-4 space-y-2">
            <li><Link href="/collections/flooring-carpets" className="text-forest hover:underline underline-offset-4">Flooring, blinds, carpets and artificial grass</Link></li>
            <li><Link href="/services/installation-services" className="text-forest hover:underline underline-offset-4">Installation, wallpaper and interiors</Link></li>
            <li><Link href="/shop" className="text-forest hover:underline underline-offset-4">Furniture sale, repair and maintenance</Link></li>
            <li><Link href="/services#div-cleaning" className="text-forest hover:underline underline-offset-4">Home, office and commercial cleaning</Link></li>
          </ul>
          {(address || s.phone || s.email) && (
            <>
              <h2 className="mt-8 text-2xl">Contact</h2>
              <ul className="mt-4 space-y-2">
                {address && <li>{address}</li>}
                {s.phone && <li><a href={telHref(s.phone)} className="text-forest hover:underline underline-offset-4">{formatIndianPhone(s.phone)}</a></li>}
                {s.email && <li><a href={`mailto:${s.email}`} className="text-forest hover:underline underline-offset-4 [overflow-wrap:anywhere]">{s.email}</a></li>}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
