import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export type SiteSettings = Awaited<ReturnType<typeof getSiteSettings>>;

/** Brand and contact details (row id = 1). Cached once per page request. */
export const getSiteSettings = cache(async () => {
  const s = await db.siteSetting.findUnique({ where: { id: 1 } });
  // Fallback keeps the site usable even before the database is seeded.
  return (
    s ?? {
      id: 1,
      brandName: "NEW MAHARAJA CARPETS",
      tagline: "",
      logoUrl: null,
      phone: "",
      email: "",
      whatsappNumber: "",
      addressLine: "",
      city: "",
      state: "",
      pincode: "",
      gstin: "",
      businessHours: "",
      deliveryFeePaise: 0,
      freeDeliveryAbovePaise: null as number | null,
      invoicePrefix: "INV",
      bookingDays: "1,2,3,4,5,6",
      bookingNoticeHours: 24,
      bookingMaxDays: 30,
      quoteValidityDays: 15,
      quoteTerms: "",
      socialFacebook: "",
      socialInstagram: "",
      socialYoutube: "",
      socialLinkedin: "",
      allowIndexing: true,
      googleVerification: "",
      defaultMetaDescription: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  );
});

/** The shop's address on one line: "7, Example Lane, Kolkata – 700014". Parts that are not filled in are left out. */
export function businessAddress(s: { addressLine: string; city: string; pincode: string; state: string }) {
  return [s.addressLine, [s.city, s.pincode].filter(Boolean).join(" – "), s.state].filter(Boolean).join(", ");
}

/** Title of the home page in browser tabs and search results. */
export function homeTitle(s: { brandName: string; city: string }) {
  return `${s.brandName}: Flooring, Blinds, Carpets and Interiors${s.city ? ` in ${s.city}` : ""}`;
}

export const getAnnouncements = cache(async () =>
  db.announcement.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, message: true, linkUrl: true },
  }),
);
