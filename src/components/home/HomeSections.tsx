import Link from "next/link";
import { ArrowUpRight, ShoppingBag, CalendarCheck, FileText, Sparkles, Sofa, Layers, Ruler } from "lucide-react";
import { HeroIllustration } from "@/components/home/HeroIllustration";
import { CollectionTabs } from "@/components/home/CollectionTabs";
import { productCategoryIcon, serviceCategoryIcon, fallbackIcon } from "@/components/home/categoryIcons";
import type { HomeData } from "@/components/home/home-data";
import { ProductCard } from "@/components/shop/ProductCard";
import { CampaignBanners } from "@/components/campaigns/CampaignBanners";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { formatIndianPhone, telHref } from "@/lib/whatsapp";

/*
 * The sections of the homepage. Every website design (Admin > Website design) uses them,
 * with its own colours, lettering and order. The texts are edited in Admin > Website content.
 */

/** Hero */
export function ClassicHero({ t }: HomeData) {
  return (
    <section className="relative overflow-hidden bg-forest-deep text-ivory">
      <div className="container-site grid items-center gap-10 py-16 md:py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-24">
        <div>
          <h1 className="font-display text-[2.9rem] leading-[1.02] text-ivory sm:text-6xl xl:text-[4.4rem]">
            {t("home.heroTitle").split("\n").map((l, i) => <span key={i} className="block">{l}</span>)}
          </h1>
          <p className="measure mt-6 text-lg text-ivory/80 md:text-xl">
            {t("home.heroText")}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/services" className="btn btn-gold">Explore Our Services</Link>
            <Link href="/shop" className="btn btn-outline-light">Shop Our Products</Link>
            <Link href="/request-a-quote" className="btn btn-outline-light">Get a Free Quote</Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-xl lg:max-w-none">
          <HeroIllustration />
        </div>
      </div>
    </section>
  );
}

/** Campaigns running now (Admin > Campaigns). Nothing is shown when there are none. */
export function Campaigns({ campaigns }: HomeData) {
  return (
    <>
      {campaigns.length > 0 && (
        <section aria-labelledby="offers-title" className="py-10 md:py-14">
          <div className="container-site">
            <h2 id="offers-title" className="sr-only">Offers</h2>
            <CampaignBanners campaigns={campaigns.slice(0, 3)} />
            {campaigns.length > 3 && <Link href="/offers" className="mt-6 inline-block font-semibold text-forest underline-offset-4 hover:underline">See all {campaigns.length} offers</Link>}
          </div>
        </section>
      )}
    </>
  );
}

/** Shop products | Book services | Request a quote */
export function Paths({ pair }: HomeData) {
  return (
    <section aria-labelledby="paths-title" className="home-paths border-b border-ivory-deep bg-white">
      <h2 id="paths-title" className="sr-only">How would you like to start?</h2>
      <div className="container-site grid divide-y divide-ivory-deep md:grid-cols-3 md:divide-x md:divide-y-0">
        {[
          { icon: ShoppingBag, ...pair("home.path1"), href: "/shop", cta: "Browse the shop" },
          { icon: CalendarCheck, ...pair("home.path2"), href: "/book-a-service", cta: "Book a service" },
          { icon: FileText, ...pair("home.path3"), href: "/request-a-quote", cta: "Request a quote" },
        ].map(({ icon: Icon, title, text, href, cta }) => (
          <Link key={href} href={href} className="group flex flex-col gap-3 py-9 md:px-8 md:first:pl-0 md:last:pr-0">
            <Icon className="size-7 text-gold" strokeWidth={1.5} aria-hidden="true" />
            <h3 className="font-display text-3xl">{title}</h3>
            <p className="text-stone">{text}</p>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-2 font-semibold text-forest group-hover:underline underline-offset-4">
              {cta}
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Our complete solutions (the four divisions) */
export function Solutions({ t, pair }: HomeData) {
  return (
    <section aria-labelledby="solutions-title" className="py-20 md:py-24">
      <div className="container-site">
        <h2 id="solutions-title" className="max-w-2xl text-4xl md:text-5xl">{t("home.solutionsTitle")}</h2>
        <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Layers, ...pair("home.solution1"), href: "/collections/flooring-carpets" },
            { icon: Ruler, ...pair("home.solution2"), href: "/services/installation-services" },
            { icon: Sofa, ...pair("home.solution3"), href: "/shop/home-furniture" },
            { icon: Sparkles, ...pair("home.solution4"), href: "/services#div-cleaning" },
          ].map(({ icon: Icon, title, text, href }) => (
            <li key={href} className="border-t-2 border-gold pt-6">
              <Icon className="size-6 text-forest" strokeWidth={1.5} aria-hidden="true" />
              <h3 className="mt-4 text-[1.75rem]">
                <Link href={href} className="hover:text-forest">{title}</Link>
              </h3>
              <p className="mt-2 text-[0.95rem] text-stone">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Featured products */
export function Featured({ featured }: HomeData) {
  return (
    <>
      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="home-featured bg-white py-20 md:py-24">
          <div className="container-site">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="featured-title" className="text-4xl md:text-5xl">Featured products</h2>
              <Link href="/shop" className="btn btn-outline">View all products</Link>
            </div>
            <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {featured.map((p, i) => (
                <li key={p.id}><ProductCard product={p} priority={i < 4} /></li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}

/** Shop by category */
export function Categories({ t, categories }: HomeData) {
  return (
    <section aria-labelledby="categories-title" className="py-20 md:py-24">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="categories-title" className="text-4xl md:text-5xl">Shop by category</h2>
            <p className="measure mt-3 text-stone">{t("home.categoriesText")}</p>
          </div>
        </div>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-card border border-ivory-deep bg-ivory-deep sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const Icon = productCategoryIcon[c.slug] ?? fallbackIcon;
            return (
              <li key={c.slug} className="bg-ivory">
                <Link href={`/shop/${c.slug}`} className="group flex h-full flex-col p-7 transition-colors hover:bg-white">
                  <Icon className="size-8 text-gold" strokeWidth={1.4} aria-hidden="true" />
                  <h3 className="mt-6 font-display text-[1.65rem]">{c.name}</h3>
                  <p className="mt-2 text-[0.93rem] text-stone">{c.description}</p>
                  <p className="mt-5 text-sm font-semibold text-gold-ink">{c.children.length} ranges</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Collections: office, sofas, flooring, grass, wallpaper, curtains and blinds */
export function Collections({ tabs }: HomeData) {
  return (
    <>
      {tabs.length > 0 && (
        <section aria-labelledby="collections-title" className="home-collections bg-white py-20 md:py-24">
          <div className="container-site">
            <h2 id="collections-title" className="text-4xl md:text-5xl">Shop the collections</h2>
            <div className="mt-8">
              <CollectionTabs tabs={tabs} />
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/** Professional services. The cleaning services have their own section further down. */
export function Services({ t, services }: HomeData) {
  const main = services.filter((sc) => sc.division !== "cleaning");
  return (
    <section aria-labelledby="services-title" className="home-services py-20 md:py-24">
      <div className="container-site grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-40 lg:self-start">
          <h2 id="services-title" className="text-4xl md:text-5xl">{t("home.servicesTitle")}</h2>
          <p className="measure mt-4 text-stone">
            {t("home.servicesText")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/book-a-service" className="btn btn-primary">Book a Service</Link>
            <Link href="/services" className="btn btn-outline">All services</Link>
          </div>
        </div>
        <ul className="divide-y divide-ivory-deep border-y border-ivory-deep">
          {main.map((sc) => {
            const Icon = serviceCategoryIcon[sc.slug] ?? fallbackIcon;
            const quoteOnly = sc.services.every((s) => s.bookingMode === "quote");
            return (
              <li key={sc.slug}>
                <Link href={`/services/${sc.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-5 py-6">
                  <Icon className="mt-1 size-6 text-gold" strokeWidth={1.5} aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-2xl group-hover:text-forest">{sc.name}</h3>
                    <p className="mt-1 text-[0.95rem] text-stone">{sc.summary}</p>
                  </div>
                  <span className="mt-1.5 hidden whitespace-nowrap text-sm font-semibold text-forest sm:block">{quoteOnly ? "Get a quote" : "Book now"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Home and office deep cleaning */
export function Cleaning({ t, cleaning }: HomeData) {
  return (
    <section aria-labelledby="cleaning-title" className="home-cleaning bg-forest-deep text-ivory">
      <div className="container-site grid gap-12 py-20 md:py-24 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <h2 id="cleaning-title" className="text-4xl text-ivory md:text-5xl">{t("home.cleaningTitle")}</h2>
          <p className="measure mt-4 text-ivory/80">
            {t("home.cleaningText")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/book-a-service" className="btn btn-gold">Book a cleaning</Link>
            <Link href="/services/office-commercial-cleaning" className="btn btn-outline-light">Office cleaning quote</Link>
          </div>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-card bg-ivory/10 sm:grid-cols-2">
          {cleaning.map((sc) => {
            const Icon = serviceCategoryIcon[sc.slug] ?? fallbackIcon;
            return (
              <li key={sc.slug} className="bg-forest-deep">
                <Link href={`/services/${sc.slug}`} className="group flex h-full flex-col gap-2 p-6 transition-colors hover:bg-forest">
                  <Icon className="size-6 text-gold-soft" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="font-display text-2xl text-ivory">{sc.name}</h3>
                  <p className="text-sm text-ivory/70">{sc.summary}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Why choose us: features of how we work, no unverified claims */
export function Why({ t, pair }: HomeData) {
  return (
    <section aria-labelledby="why-title" className="home-why py-20 md:py-24">
      <div className="container-site">
        <h2 id="why-title" className="text-4xl md:text-5xl">{t("home.whyTitle")}</h2>
        <dl className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => pair(`home.why${n}`)).map(({ title, text }, i) => (
            <div key={i}>
              <dt className="font-display text-2xl text-forest-deep">{title}</dt>
              <dd className="mt-2 text-[0.95rem] text-stone">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** How it works (a real sequence, so numbered) */
export function How({ t, pair }: HomeData) {
  return (
    <section aria-labelledby="how-title" className="home-how bg-white py-20 md:py-24">
      <div className="container-site">
        <h2 id="how-title" className="text-4xl md:text-5xl">{t("home.howTitle")}</h2>
        <p className="measure mt-3 text-stone">
          {t("home.howText")}
        </p>
        <ol className="mt-12 grid gap-10 md:grid-cols-4 md:gap-6">
          {[1, 2, 3, 4].map((n) => pair(`home.how${n}`)).map(({ title, text }, i) => (
            <li key={i}>
              <div className="flex items-center gap-3 text-gold">
                <span className="font-display text-4xl font-semibold leading-none">{i + 1}</span>
                <div className="dimension-line hidden flex-1 md:block" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-2xl">{title}</h3>
              <p className="mt-2 text-[0.95rem] text-stone">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** FAQs */
export function Faq({ t, faqs }: HomeData) {
  return (
    <>
      {faqs.length > 0 && (
        <section aria-labelledby="faq-title" className="home-faq py-20 md:py-24">
          <div className="container-site grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <h2 id="faq-title" className="text-4xl md:text-5xl">{t("home.faqTitle")}</h2>
              <p className="measure mt-4 text-stone">{t("home.faqText")}</p>
            </div>
            <div className="divide-y divide-ivory-deep border-y border-ivory-deep">
              {faqs.map((f) => (
                <details key={f.id} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-[1.4rem] font-semibold text-forest-deep [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-gold text-gold transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="measure pb-6 text-stone">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/** Request a quote, contact and WhatsApp */
export function Quote({ t, settings, wa }: HomeData) {
  return (
    <section aria-labelledby="quote-title" className="home-quote bg-forest text-ivory">
      <div className="container-site grid items-center gap-8 py-16 md:grid-cols-[1.3fr_1fr] md:py-20">
        <div>
          <h2 id="quote-title" className="text-4xl text-ivory md:text-5xl">{t("home.quoteTitle")}</h2>
          <p className="measure mt-4 text-ivory/80">{t("home.quoteText")}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col md:items-start lg:flex-row lg:justify-end">
          <Link href="/request-a-quote" className="btn btn-gold">Request a Quote</Link>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-outline-light"><WhatsAppIcon /> WhatsApp us</a>
          )}
          {settings.phone && <a href={telHref(settings.phone)} className="btn btn-outline-light">Call {formatIndianPhone(settings.phone)}</a>}
          {!wa && !settings.phone && <Link href="/contact" className="btn btn-outline-light">Contact us</Link>}
        </div>
      </div>
    </section>
  );
}
