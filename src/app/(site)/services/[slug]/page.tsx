import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { JsonLd } from "@/components/ui/JsonLd";
import { db } from "@/lib/db";
import { serviceData, withCity } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";

type Props = { params: Promise<{ slug: string }> };

async function getServiceCategory(slug: string) {
  return db.serviceCategory.findFirst({
    where: { slug, isActive: true },
    include: { services: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sc = await getServiceCategory((await params).slug);
  if (!sc) return {};
  return { title: sc.seoTitle ?? withCity(sc.name, await getSiteSettings()), description: sc.seoDescription ?? sc.summary, alternates: { canonical: `/services/${sc.slug}` } };
}

export default async function ServiceCategoryPage({ params }: Props) {
  const sc = await getServiceCategory((await params).slug);
  if (!sc) notFound();

  return (
    <>
      <JsonLd data={serviceData(await getSiteSettings(), sc)} />
      <WhatsAppFloat topic="service" about={sc.name} />
      <PageHeader title={sc.name} intro={sc.summary} crumbs={[{ label: "Our Services", href: "/services" }, { label: sc.name }]} />
      <div className="container-site grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="list-title">
          {sc.description && <div className="mb-10 max-w-prose space-y-3 text-[0.95rem] leading-relaxed">{sc.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}
          <h2 id="list-title" className="text-3xl">Services in this category</h2>
          <p className="mt-2 text-sm text-stone">
            Choose a date and time online. {sc.services.some((s) => s.bookingMode === "quote") ? "For these services we first visit to measure or assess, then send you a quotation." : "We call you to confirm the booking and price."}
          </p>
          <ul className="mt-6 divide-y divide-ivory-deep border-y border-ivory-deep">
            {sc.services.map((s) => {
              const quote = s.bookingMode === "quote";
              return (
                <li key={s.slug} id={s.slug} className="flex scroll-mt-40 flex-wrap items-center justify-between gap-3 py-4">
                  <span><span className="font-medium text-forest-deep">{s.name}</span>{s.summary && <span className="block text-sm text-stone">{s.summary}</span>}</span>
                  <span className="flex flex-wrap items-center gap-4">
                    <span className="text-sm text-stone">
                      {s.startingPricePaise != null
                        ? `From ₹${(s.startingPricePaise / 100).toLocaleString("en-IN")}`
                        : quote ? "Quoted after a site visit" : "Price confirmed on call"}
                    </span>
                    {quote && (
                      <Link href={`/request-a-quote?service=${s.slug}`} className="text-sm text-stone hover:text-forest hover:underline underline-offset-4">
                        Get a quote
                      </Link>
                    )}
                    <Link href={`/book-a-service?service=${s.slug}`} className="btn btn-outline btn-sm" aria-label={`${quote ? "Book a site visit" : "Book now"}: ${s.name}`}>
                      {quote ? "Book a site visit" : "Book now"}
                    </Link>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="self-start rounded-card bg-forest-deep p-8 text-ivory lg:sticky lg:top-40">
          <h2 className="text-3xl text-ivory">Not sure which service you need?</h2>
          <p className="mt-3 text-ivory/80">Send us a photo and a short description, and we will suggest the right service.</p>
          <div className="mt-6 [&_.btn-outline]:border-gold-soft [&_.btn-outline]:text-ivory [&_.text-gold-ink]:text-gold-soft">
            <ContactOptions topic="service" extra={sc.name} />
          </div>
        </aside>
      </div>
    </>
  );
}
