import type { Metadata } from "next";
import { pageMeta } from "@/lib/content";
import Link from "next/link";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { QuoteRequestForm } from "@/components/quotes/QuoteRequestForm";
import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { guessProjectType, PROJECT_TYPES } from "@/lib/quote-labels";
import { today } from "@/lib/quotes";
import { FOR_SALE } from "@/lib/for-sale";

export const generateMetadata = (): Promise<Metadata> => pageMeta("quote");

type Props = { searchParams: Promise<{ product?: string; service?: string; category?: string; type?: string }> };

export default async function RequestQuotePage({ searchParams }: Props) {
  const sp = await searchParams;
  const [product, service, category, customer] = await Promise.all([
    sp.product ? db.product.findFirst({ where: { slug: sp.product, ...FOR_SALE }, select: { slug: true, name: true, category: { select: { slug: true } } } }) : null,
    sp.service ? db.service.findUnique({ where: { slug: sp.service }, select: { slug: true, name: true, category: { select: { slug: true } } } }) : null,
    sp.category ? db.category.findUnique({ where: { slug: sp.category }, select: { slug: true, name: true } }) : null,
    getCurrentCustomer(),
  ]);
  const saved = customer ? await db.address.findMany({ where: { userId: customer.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] }) : [];

  const initialType =
    (sp.type && PROJECT_TYPES[sp.type] ? sp.type : "") ||
    guessProjectType(product ? `${product.category.slug} ${product.slug}` : service ? `${service.category.slug} ${service.slug}` : category?.slug ?? "");
  const source = {
    product: product?.slug,
    service: service?.slug,
    category: category?.slug,
    label: product?.name ?? service?.name ?? category?.name ?? "",
  };
  const here = `/request-a-quote${sp.product ? `?product=${sp.product}` : sp.service ? `?service=${sp.service}` : sp.category ? `?category=${sp.category}` : ""}`;

  return (
    <>
      <WhatsAppFloat topic="quote" />
      <PageHeader
        title="Request a quote"
        intro="Custom furniture, bulk orders, commercial cleaning, flooring, wallpaper, curtains, blinds and installation projects."
        crumbs={[{ label: "Request a quote" }]}
      />
      <div className="container-site py-10">
        {!customer && (
          <p className="mb-6 flex gap-3 rounded-md bg-white p-4 text-sm">
            <Info className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden="true" />
            <span>
              <Link href={`/account/login?next=${encodeURIComponent(here)}`} className="font-semibold text-forest underline underline-offset-4">Sign in</Link>{" "}
              to use saved addresses and keep all your quotations in your account. You can also continue as a guest.
            </span>
          </p>
        )}
        <QuoteRequestForm
          initialType={initialType}
          source={source}
          minDate={today()}
          customer={customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null}
          saved={saved}
        />
      </div>
    </>
  );
}
