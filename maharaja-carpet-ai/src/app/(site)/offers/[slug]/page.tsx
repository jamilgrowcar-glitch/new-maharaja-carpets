import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { untilText } from "@/components/campaigns/CampaignBanners";
import { CodeTicket } from "@/components/campaigns/CodeTicket";
import { ProductCard } from "@/components/shop/ProductCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { RichText } from "@/components/ui/RichText";
import { can, getCurrentStaff } from "@/lib/auth";
import { campaignProducts, getCampaign, publicCode, todayIN, type CampaignView } from "@/lib/campaigns";

type Props = { params: Promise<{ slug: string }> };

/** live = everyone; ended = a short note; preview = only staff who manage campaigns; null = page not found */
async function viewOf(c: CampaignView | null): Promise<"live" | "ended" | "preview" | null> {
  if (!c) return null;
  const today = todayIN();
  if (c.isPublished && c.startsOn <= today) return c.endsOn && c.endsOn < today ? "ended" : "live";
  const staff = await getCurrentStaff();
  return staff && !staff.mustChangePassword && can(staff, "campaigns.edit") ? "preview" : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCampaign((await params).slug);
  const view = await viewOf(c);
  if (!c || !view) return {};
  const title = c.seoTitle || c.title;
  const description = c.seoDescription || c.summary || undefined;
  return {
    title,
    description,
    alternates: { canonical: `/offers/${c.slug}` },
    openGraph: { title, description, images: c.imageUrl ? [c.imageUrl] : [] },
    ...(view === "live" ? {} : { robots: { index: false } }),
  };
}

export default async function OfferPage({ params }: Props) {
  const c = await getCampaign((await params).slug);
  const view = await viewOf(c);
  if (!c || !view) notFound();
  const crumbs = [{ label: "Offers", href: "/offers" }, { label: c.title }];

  if (view === "ended") {
    return (
      <>
        <PageHeader title={c.title} crumbs={crumbs} />
        <div className="container-site py-16 text-center">
          <h2 className="text-3xl">This offer has ended</h2>
          <p className="mx-auto mt-2 max-w-md text-stone">See what is on offer now, or browse the shop.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/offers" className="btn btn-primary">Current offers</Link>
            <Link href="/shop" className="btn btn-outline">Shop products</Link>
          </div>
        </div>
      </>
    );
  }

  const code = publicCode(c);
  const products = await campaignProducts(c);
  const external = /^https:/.test(c.buttonUrl);
  const button = c.buttonUrl && c.buttonLabel && (
    external ? <a href={c.buttonUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">{c.buttonLabel}</a> : <Link href={c.buttonUrl} className="btn btn-primary">{c.buttonLabel}</Link>
  );
  const hasMain = Boolean(c.imageUrl || c.body || button);

  return (
    <>
      {view === "preview" && <p role="status" className="bg-gold px-5 py-3 text-center text-sm font-semibold text-on-gold">Preview for staff. Visitors can&apos;t see this page yet.</p>}
      <WhatsAppFloat topic="offer" about={c.title} />
      <PageHeader title={c.title} intro={c.summary} crumbs={crumbs} />
      <div className="container-site space-y-14 py-12 md:py-14">
        {(hasMain || code || c.endsOn) && (
          <div className={`grid items-start gap-10 ${code && hasMain ? "lg:grid-cols-[1fr_24rem]" : "max-w-3xl"}`}>
            {hasMain && (
              <div className="space-y-8">
                {c.imageUrl && (
                  <div className="relative aspect-[16/9] overflow-hidden rounded-card bg-ivory-deep">
                    <Image src={c.imageUrl} alt={c.imageAlt} fill preload sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
                  </div>
                )}
                {c.endsOn && <p className="font-semibold text-forest-deep">{untilText(c)}</p>}
                {c.body && <RichText className="measure" text={c.body} />}
                {button && <p>{button}</p>}
              </div>
            )}
            {!hasMain && !code && <p className="font-semibold text-forest-deep">{untilText(c)}</p>}
            {code && <CodeTicket code={code} />}
          </div>
        )}
        {products.length > 0 && (
          <section aria-labelledby="offer-products">
            <h2 id="offer-products" className="text-4xl">In this offer</h2>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {products.map((p) => <li key={p.id}><ProductCard product={p} /></li>)}
            </ul>
          </section>
        )}
        {products.length === 0 && !button && <Link href="/shop" className="btn btn-outline">Shop products</Link>}
      </div>
    </>
  );
}
