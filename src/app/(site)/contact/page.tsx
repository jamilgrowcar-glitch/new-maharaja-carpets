import type { Metadata } from "next";
import { getPageText, pageMeta } from "@/lib/content";
import { JsonLd } from "@/components/ui/JsonLd";
import { getServiceTree } from "@/lib/navigation";
import { ranges } from "@/lib/ranges";
import { businessData } from "@/lib/seo";
import { PageHeader } from "@/components/ui/PageHeader";
import { FaqSection } from "@/components/ui/FaqSection";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { businessAddress, getSiteSettings } from "@/lib/settings";

export const generateMetadata = (): Promise<Metadata> => pageMeta("contact");

// A contact form with backend storage is added with the enquiry module (Phase 10).
export default async function ContactPage() {
  const s = await getSiteSettings();
  const t = await getPageText();
  const address = businessAddress(s);
  return (
    <>
      <JsonLd data={businessData(s, await getServiceTree(), ranges(t))} />
      <PageHeader title="Contact us" intro={t("contact.intro")} crumbs={[{ label: "Contact Us" }]} />
      <div className="container-site grid gap-12 py-14 lg:grid-cols-2">
        <section aria-labelledby="reach-title">
          <h2 id="reach-title" className="text-3xl">Reach us directly</h2>
          <div className="mt-6">
            <ContactOptions onContactPage />
          </div>
        </section>
        {(address || s.businessHours) && (
          <section aria-labelledby="visit-title" className="rounded-card bg-white p-8">
            <h2 id="visit-title" className="text-3xl">Visit us</h2>
            <p className="mt-4 font-semibold text-forest-deep">{s.brandName}</p>
            {address && <p className="mt-1">{address}</p>}
            {s.businessHours && <p className="mt-2 text-stone">{s.businessHours}</p>}
          </section>
        )}
      </div>
      <FaqSection topic="contact" />
    </>
  );
}
