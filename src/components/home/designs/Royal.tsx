import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Cleaning, Collections, Faq, Featured, How, Paths, Quote, Why } from "@/components/home/HomeSections";
import { CategoryPhotos, Headline, Photo, solutions } from "./shared";

/** The woven border and fringe at the end of a carpet. */
const Band = () => <div className="royal-band" aria-hidden="true" />;

/** "Royal carpet": madder red, indigo and saffron, with a woven border. */
export function RoyalHome(d: HomeData) {
  const { t } = d;
  return (
    <>
      <section className="royal-hero">
        <div className="royal-say">
          <Headline t={t} />
          <p>{t("home.heroText")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/services" className="btn btn-gold">Explore Our Services</Link>
            <Link href="/shop" className="btn btn-outline-light">Shop Our Products</Link>
            <Link href="/request-a-quote" className="btn btn-outline-light">Get a Free Quote</Link>
          </div>
        </div>
        <Photo name="pattern" preload sizes="(min-width: 900px) 50vw, 100vw" />
      </section>
      <Band />
      <Campaigns {...d} />
      <section aria-labelledby="solutions-title" className="royal-solutions">
        <div className="container-site">
          <h2 id="solutions-title">{t("home.solutionsTitle")}</h2>
          <ul>
            {solutions(d).map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="group">
                  <Photo name={s.photo} decorative sizes="(min-width: 900px) 25vw, 50vw" />
                  <h3 className="group-hover:underline underline-offset-4">{s.title}</h3>
                  <p>{s.text}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Featured {...d} />
      <Band />
      <section aria-labelledby="services-title" className="royal-services">
        <Photo name="bedroom" sizes="(min-width: 900px) 50vw, 100vw" />
        <div className="royal-services-text">
          <h2 id="services-title">{t("home.servicesTitle")}</h2>
          <p>{t("home.servicesText")}</p>
          <ul>
            {d.services.filter((sc) => sc.division !== "cleaning").map((sc) => <li key={sc.slug}><Link href={`/services/${sc.slug}`}>{sc.name}</Link></li>)}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Link href="/book-a-service" className="btn btn-gold">Book a Service</Link>
            <Link href="/services" className="btn btn-outline-light">All services</Link>
          </div>
        </div>
      </section>
      <CategoryPhotos {...d} />
      <Collections {...d} />
      <Paths {...d} />
      <Why {...d} />
      <How {...d} />
      <Cleaning {...d} />
      <Faq {...d} />
      <Quote {...d} />
    </>
  );
}
