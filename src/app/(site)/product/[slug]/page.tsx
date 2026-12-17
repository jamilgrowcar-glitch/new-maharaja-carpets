import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Info, Ruler, Truck, ShieldCheck } from "lucide-react";
import { ProductGallery } from "@/components/product/ProductGallery";
import { BuyBox } from "@/components/product/BuyBox";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { ProductCard } from "@/components/shop/ProductCard";
import { getProductBySlug, relatedProducts } from "@/lib/catalog";
import { getSiteSettings } from "@/lib/settings";
import { whatsappLink } from "@/lib/whatsapp";
import { effectivePrice } from "@/lib/money";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";
import { WishlistButton } from "@/components/product/WishlistButton";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.seoTitle ?? p.name,
    description: p.seoDescription ?? (p.shortDescription || p.description.slice(0, 155)),
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: p.shortDescription, images: p.images[0] && !p.images[0].url.endsWith(".svg") ? [p.images[0].url] : [] },
    // Demo listings must not appear in search engines
    ...(p.isDemo ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();

  const [settings, related, customer] = await Promise.all([getSiteSettings(), relatedProducts(product.id, product.categoryId), getCurrentCustomer()]);
  const saved = customer
    ? Boolean(await db.wishlistItem.findUnique({ where: { userId_productId: { userId: customer.id, productId: product.id } }, select: { id: true } }))
    : false;
  const about = `${product.name} (SKU ${product.sku})`;
  const wa = whatsappLink(settings, "product", about);
  const quoteHref = `/request-a-quote?product=${product.slug}`;

  const facts: [string, string][] = (
    [
      ["Brand", product.brand?.name ?? ""],
      ["Material", product.material],
      ["Colour", product.colour],
      ["Dimensions", product.dimensions],
      ["Size", product.size],
      ["Thickness", product.thickness],
      ["Sold per", product.unit],
    ] as [string, string][]
  ).filter(([, v]) => v);

  const price = effectivePrice(product);
  const jsonLd =
    !product.isDemo && product.priceType === "fixed" && price.current != null
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.sku,
          description: product.shortDescription || product.description,
          image: product.images.map((i) => i.url),
          brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: (price.current / 100).toFixed(2),
            availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          },
        }
      : null;

  return (
    <div className="container-site py-8 md:py-12">
      <WhatsAppFloat topic="product" about={about} />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}

      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-stone">
          <li><Link href="/" className="hover:text-forest">Home</Link></li>
          <li className="flex items-center gap-1"><ChevronRight className="size-3.5" aria-hidden="true" /><Link href="/shop" className="hover:text-forest">Shop</Link></li>
          {product.category.parent && (
            <li className="flex items-center gap-1"><ChevronRight className="size-3.5" aria-hidden="true" /><Link href={`/shop/${product.category.parent.slug}`} className="hover:text-forest">{product.category.parent.name}</Link></li>
          )}
          <li className="flex items-center gap-1"><ChevronRight className="size-3.5" aria-hidden="true" /><Link href={`/shop/${product.category.slug}`} className="hover:text-forest">{product.category.name}</Link></li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <ProductGallery images={product.images.map((i) => ({ url: i.url, alt: i.alt }))} name={product.name} />

        <div>
          {product.isDemo && (
            <p className="mb-5 flex gap-2.5 rounded-card border border-gold/50 bg-white p-4 text-sm text-charcoal">
              <Info className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden="true" />
              <span><strong>Demo listing.</strong> This product, its price, specifications and representative photos are examples for testing the shop, not a real offer.</span>
            </p>
          )}
          <p className="text-sm text-stone">{product.category.name}</p>
          <h1 className="mt-2 text-4xl md:text-5xl">{product.name}</h1>
          {product.shortDescription && <p className="mt-4 text-lg text-stone">{product.shortDescription}</p>}

          <div className="mt-6 border-t border-ivory-deep pt-6">
            <BuyBox
              product={{
                id: product.id,
                sku: product.sku,
                unit: product.unit,
                priceType: product.priceType,
                pricePaise: product.pricePaise,
                salePricePaise: product.salePricePaise,
                stock: product.stock,
                priceIncludesTax: product.priceIncludesTax,
                gstRate: product.gstRate,
              }}
              variants={product.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, stock: v.stock, pricePaise: v.pricePaise, salePricePaise: v.salePricePaise }))}
              whatsappHref={wa}
              quoteHref={quoteHref}
            />
            <div className="mt-4">
              <WishlistButton productId={product.id} saved={saved} back={`/product/${product.slug}`} />
            </div>
          </div>

          <ul className="mt-8 space-y-3 border-t border-ivory-deep pt-6 text-[0.95rem]">
            <li className="flex gap-3">
              <Truck className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.6} aria-hidden="true" />
              <span>{product.deliveryInfo || "Delivery charges and timeline are confirmed before you pay."}</span>
            </li>
            <li className="flex gap-3">
              <Ruler className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.6} aria-hidden="true" />
              <span>{product.installationAvailable ? "Installation available from our team. Charges, if any, are confirmed with your order or quotation." : "Installation is not offered for this product."}</span>
            </li>
            <li className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.6} aria-hidden="true" />
              <span>{product.warranty || "Warranty details are available on request."}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-16 grid gap-12 border-t border-ivory-deep pt-12 lg:grid-cols-2">
        <section aria-labelledby="desc-title">
          <h2 id="desc-title" className="text-3xl">Description</h2>
          <div className="measure mt-4 space-y-4 text-[1.02rem]">
            {product.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
          </div>
        </section>

        {(facts.length > 0 || product.specs.length > 0) && (
          <section aria-labelledby="spec-title">
            <h2 id="spec-title" className="text-3xl">Specifications</h2>
            <dl className="mt-4 divide-y divide-ivory-deep border-y border-ivory-deep">
              {[...facts, ...product.specs.map((s) => [s.label, s.value] as [string, string]), ["HSN code", product.hsnCode] as [string, string]]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[10rem_1fr] gap-4 py-3 text-[0.95rem]">
                    <dt className="text-stone">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mt-20">
          <h2 id="related-title" className="text-3xl md:text-4xl">You may also like</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => (
              <li key={p.id}><ProductCard product={p} /></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
