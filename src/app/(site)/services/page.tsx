import type { Metadata } from "next";
import { getPageText, pageMeta } from "@/lib/content";
import { ranges } from "@/lib/ranges";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { FaqSection } from "@/components/ui/FaqSection";
import { serviceCategoryIcon, fallbackIcon } from "@/components/home/categoryIcons";
import { getServiceTree } from "@/lib/navigation";

export const generateMetadata = (): Promise<Metadata> => pageMeta("services");

const divisions = [
  { key: "flooring", title: "Flooring, blinds and carpets" },
  { key: "installation", title: "Installation and interior solutions" },
  { key: "furniture", title: "Furniture repair and maintenance" },
  { key: "cleaning", title: "Cleaning" },
];

export default async function ServicesPage() {
  const [tree, t] = await Promise.all([getServiceTree(), getPageText()]);
  return (
    <>
      <PageHeader
        title="Our services"
        intro="Flooring, blinds and carpets, interiors, furniture repair and cleaning for homes, offices, hotels and commercial spaces."
        crumbs={[{ label: "Our Services" }]}
      />
      <div className="container-site space-y-16 py-14">
        <section aria-labelledby="range-title">
          <h2 id="range-title" className="text-3xl md:text-4xl">{t("services.rangeTitle")}</h2>
          <ul className="mt-6 grid gap-x-10 border-t border-ivory-deep sm:grid-cols-2 lg:grid-cols-3">
            {ranges(t).map((r) => (
              <li key={r.href} className="border-b border-ivory-deep py-5">
                <h3 className="text-xl"><Link href={r.href} className="hover:text-forest hover:underline underline-offset-4">{r.title}</Link></h3>
                <p className="mt-1 text-[0.95rem] text-stone">{r.text}</p>
              </li>
            ))}
          </ul>
          <Link href="/request-a-quote" className="btn btn-primary mt-8">Request a quote</Link>
        </section>
        {divisions.map((d) => {
          const groups = tree.filter((sc) => sc.division === d.key);
          if (groups.length === 0) return null;
          // A group on its own gets the full width and lists its services, instead of one small card in an empty row.
          if (groups.length === 1) {
            const [sc] = groups;
            const Icon = serviceCategoryIcon[sc.slug] ?? fallbackIcon;
            return (
              <section key={d.key} aria-labelledby={`div-${d.key}`}>
                <div className="grid gap-8 rounded-card border border-ivory-deep bg-white p-7 md:p-9 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
                  <div>
                    <Icon className="size-8 text-gold" strokeWidth={1.5} aria-hidden="true" />
                    <h2 id={`div-${d.key}`} className="mt-4 scroll-mt-40 text-3xl md:text-4xl">
                      <Link href={`/services/${sc.slug}`} className="hover:text-forest">{d.title}</Link>
                    </h2>
                    <p className="mt-3 text-stone">{sc.summary}</p>
                    <Link href={`/services/${sc.slug}`} className="btn btn-primary mt-6">See all {sc.services.length} services</Link>
                  </div>
                  <ul className="grid content-start gap-x-10 sm:grid-cols-2">
                    {sc.services.slice(0, 10).map((s) => (
                      <li key={s.slug} className="border-b border-ivory-deep">
                        <Link href={`/services/${sc.slug}#${s.slug}`} className="flex min-h-11 items-center py-2 hover:text-forest hover:underline underline-offset-4">{s.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          }
          return (
            <section key={d.key} aria-labelledby={`div-${d.key}`}>
              <h2 id={`div-${d.key}`} className="scroll-mt-40 border-b border-ivory-deep pb-4 text-3xl md:text-4xl">{d.title}</h2>
              <div className="mt-8 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
                {groups.map((sc) => {
                  const Icon = serviceCategoryIcon[sc.slug] ?? fallbackIcon;
                  return (
                    <article key={sc.slug} className="flex flex-col rounded-card border border-ivory-deep bg-white p-7">
                      <Icon className="size-7 text-gold" strokeWidth={1.5} aria-hidden="true" />
                      <h3 className="mt-4 text-[1.75rem]">
                        <Link href={`/services/${sc.slug}`} className="hover:text-forest">{sc.name}</Link>
                      </h3>
                      <p className="mt-2 text-[0.95rem] text-stone">{sc.summary}</p>
                      <p className="mt-4 text-sm text-gold-ink">{sc.services.length} services</p>
                      <Link href={`/services/${sc.slug}`} className="mt-auto pt-5 text-sm font-semibold text-forest hover:underline underline-offset-4">
                        See {sc.name.toLowerCase()}
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <FaqSection topic="services" />
    </>
  );
}
