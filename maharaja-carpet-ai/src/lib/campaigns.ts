import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { istParts } from "@/lib/booking-dates";
import { cardSelect } from "@/lib/catalog";
import { couponTerms, couponWorth, isLive } from "@/lib/coupon-rules";
import { withSubcategories } from "@/lib/coupons";
import { db } from "@/lib/db";
import { FOR_SALE } from "@/lib/for-sale";

/** Today's date in India, "YYYY-MM-DD". Campaigns start and end at midnight India time. */
export const todayIN = () => istParts(new Date()).ymd;

const include = {
  products: { select: { id: true, name: true } },
  categories: { select: { id: true, name: true, slug: true } },
  coupon: { include: { products: { select: { id: true, name: true, isDemo: true } }, categories: { select: { id: true, name: true } } } },
} satisfies Prisma.CampaignInclude;

export type CampaignView = Prisma.CampaignGetPayload<{ include: typeof include }>;

/** Published campaigns whose dates include today, in the order set in admin. */
export const getLiveCampaigns = cache(async (): Promise<CampaignView[]> => {
  const today = todayIN();
  return db.campaign.findMany({
    where: { isPublished: true, startsOn: { lte: today }, OR: [{ endsOn: "" }, { endsOn: { gte: today } }] },
    orderBy: [{ sortOrder: "asc" }, { id: "desc" }],
    include,
  });
});

export const getCampaign = cache((slug: string) => db.campaign.findUnique({ where: { slug }, include }));

export type PublicCode = { code: string; worth: string; description: string; terms: string[] };

/** The campaign's code, as long as customers can really use it today. */
export function publicCode(c: CampaignView): PublicCode | null {
  const k = c.coupon;
  if (!k || !k.isActive || !isLive(k, todayIN())) return null;
  const covers = [...k.categories.map((x) => x.name), ...k.products.filter((x) => !x.isDemo).map((x) => x.name)];
  return { code: k.code, worth: couponWorth(k), description: k.description, terms: couponTerms(k, covers.length > 6 ? [...covers.slice(0, 5), `and ${covers.length - 5} more`] : covers) };
}

/** Products on the campaign page: the ones chosen for the campaign or, if none were, the ones its code covers. */
export async function campaignProducts(c: CampaignView, take = 24) {
  const own = c.products.length + c.categories.length > 0;
  const from = own ? c : publicCode(c) && c.coupon?.scope === "selected" ? c.coupon : null;
  if (!from) return [];
  const categoryIds = [...(await withSubcategories(db, from.categories.map((x) => x.id)))];
  return db.product.findMany({
    where: { ...FOR_SALE, OR: [{ id: { in: from.products.map((x) => x.id) } }, { categoryId: { in: categoryIds } }] },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    take,
    select: cardSelect,
  });
}
