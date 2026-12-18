import type { Metadata } from "next";
import Link from "next/link";
import { CampaignBanners } from "@/components/campaigns/CampaignBanners";
import { PageHeader } from "@/components/ui/PageHeader";
import { getLiveCampaigns } from "@/lib/campaigns";

export async function generateMetadata(): Promise<Metadata> {
  const live = (await getLiveCampaigns()).length > 0;
  return { title: "Offers", description: "Current offers on furniture, flooring, interiors and services.", alternates: { canonical: "/offers" }, ...(live ? {} : { robots: { index: false } }) };
}

/** Every campaign running now. Managed in Admin > Campaigns. */
export default async function OffersPage() {
  const campaigns = await getLiveCampaigns();
  return (
    <>
      <PageHeader title="Offers" crumbs={[{ label: "Offers" }]} />
      <div className="container-site py-12">
        {campaigns.length > 0 ? (
          <CampaignBanners campaigns={campaigns} headingLevel="h2" />
        ) : (
          <div className="py-8 text-center">
            <h2 className="text-3xl">There are no offers right now</h2>
            <p className="mx-auto mt-2 max-w-md text-stone">New offers appear here as soon as they start.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/shop" className="btn btn-primary">Shop products</Link>
              <Link href="/services" className="btn btn-outline">Our services</Link>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
