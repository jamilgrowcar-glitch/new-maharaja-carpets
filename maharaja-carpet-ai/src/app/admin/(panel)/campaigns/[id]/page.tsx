import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { offerStatus, pickOptions } from "@/lib/admin-offers";
import { todayIN } from "@/lib/campaigns";
import { couponWorth } from "@/lib/coupon-rules";
import { db } from "@/lib/db";
import { CampaignForm, DeleteCampaign } from "@/components/admin/OfferForms";
import { OfferBadge } from "@/components/admin/OfferBits";
import { SavedNote } from "@/components/admin/SavedNote";

export const metadata: Metadata = { title: "Campaign" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

/** Edit a campaign ("new" creates one). */
export default async function CampaignAdmin({ params, searchParams }: Props) {
  await requireStaff("campaigns.edit");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = id === "new" ? null : await db.campaign.findUnique({ where: { id: Number(id) || 0 }, include: { categories: { select: { id: true } }, products: { select: { id: true } }, coupon: true } });
  if (id !== "new" && !c) notFound();
  const today = todayIN();
  const [options, coupons] = await Promise.all([pickOptions(), db.coupon.findMany({ orderBy: { code: "asc" } })]);
  const choices = coupons
    .map((k) => ({ k, status: offerStatus(k, k.isActive, today, { on: "", off: "off" }) }))
    // Ended and switched-off codes are left out, unless this campaign already uses one.
    .filter(({ k, status }) => k.id === c?.couponId || !["Ended", "off"].includes(status.label))
    .map(({ k, status }) => ({ id: k.id, label: `${k.code}: ${couponWorth(k)}${status.label ? ` (${status.label.toLowerCase()})` : ""}` }));

  // Things that would disappoint a customer who opens the campaign.
  const k = c?.coupon;
  const problem = !c || !k
    ? ""
    : !k.isActive
      ? `The code ${k.code} is switched off, so it is not shown.`
      : k.endsOn && k.endsOn < today
        ? `The code ${k.code} has ended, so it is not shown.`
        : k.startsOn > (c.startsOn > today ? c.startsOn : today)
          ? `The code ${k.code} starts later than this campaign. It is shown from its own first day.`
          : k.endsOn && (!c.endsOn || c.endsOn > k.endsOn)
            ? `The code ${k.code} ends before this campaign does. After that day the campaign stays, without the code.`
            : "";

  return (
    <div className="max-w-4xl">
      <Link href="/admin/campaigns" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Campaigns</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{c ? c.title : "New campaign"}</h1>
        {c && <OfferBadge status={offerStatus(c, c.isPublished, today, { on: "Showing now", off: "Not published" })} />}
      </div>
      {c && <p className="mt-1 text-sm"><Link href={`/offers/${c.slug}`} target="_blank" className="text-forest underline">{c.isPublished && !(c.startsOn > today) ? "View on the website" : "Preview the page"}</Link></p>}
      {sp.saved && <SavedNote stamp={sp.saved}>{c?.isPublished ? "Campaign saved." : "Campaign saved. Visitors can't see it until you tick “Published”."}</SavedNote>}
      {problem && <p className="mt-4 rounded-md border border-gold/60 bg-white p-4 text-sm">{problem}</p>}
      <div className="mt-6">
        <CampaignForm
          key={c?.updatedAt.getTime() ?? "new"}
          categories={options.categories}
          products={options.products}
          coupons={choices}
          initial={{
            id: c?.id, title: c?.title ?? "", slug: c?.slug ?? "", summary: c?.summary ?? "", body: c?.body ?? "", imageUrl: c?.imageUrl ?? null, imageAlt: c?.imageAlt ?? "", buttonLabel: c?.buttonLabel ?? "", buttonUrl: c?.buttonUrl ?? "",
            startsOn: c?.startsOn ?? "", endsOn: c?.endsOn ?? "", sortOrder: c?.sortOrder ?? 0, couponId: c?.couponId ?? 0, showOnHome: c?.showOnHome ?? true, showInBar: c?.showInBar ?? false, isPublished: c?.isPublished ?? false,
            seoTitle: c?.seoTitle ?? "", seoDescription: c?.seoDescription ?? "", categoryIds: c?.categories.map((x) => x.id) ?? [], productIds: c?.products.map((x) => x.id) ?? [],
          }}
        />
      </div>
      {c && <div className="mt-6"><DeleteCampaign id={c.id} /></div>}
    </div>
  );
}
