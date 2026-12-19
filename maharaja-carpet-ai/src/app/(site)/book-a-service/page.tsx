import type { Metadata } from "next";
import { pageMeta } from "@/lib/content";
import Link from "next/link";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { BookingForm, type ServiceOption } from "@/components/booking/BookingForm";
import { db } from "@/lib/db";
import { availability } from "@/lib/bookings";
import { getCurrentCustomer } from "@/lib/customer-auth";

export const generateMetadata = (): Promise<Metadata> => pageMeta("book");

type Props = { searchParams: Promise<{ service?: string }> };

export default async function BookServicePage({ searchParams }: Props) {
  const { service: wanted } = await searchParams;
  const [rows, days, customer] = await Promise.all([
    db.service.findMany({
      where: { isActive: true, category: { isActive: true } },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      include: { category: { select: { slug: true, name: true } } },
    }),
    availability(),
    getCurrentCustomer(),
  ]);
  const saved = customer ? await db.address.findMany({ where: { userId: customer.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] }) : [];

  const services: ServiceOption[] = rows.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    categorySlug: s.category.slug,
    categoryName: s.category.name,
    visitType: s.bookingMode === "quote" ? "inspection" : "service",
    priceLabel:
      s.startingPricePaise != null
        ? `From ₹${(s.startingPricePaise / 100).toLocaleString("en-IN")}; the exact price is confirmed before work starts.`
        : s.bookingMode === "quote"
          ? "Price is quoted after the visit."
          : "Price is confirmed when we call you, based on your answers and photos.",
  }));
  const initial = services.find((s) => s.slug === wanted)?.id ?? null;

  return (
    <>
      <WhatsAppFloat topic="booking" />
      <PageHeader
        title="Book a service"
        intro="Choose a service, a date and a time. We call you to confirm."
        crumbs={[{ label: "Our Services", href: "/services" }, { label: "Book a service" }]}
      />
      <div className="container-site py-10">
        {!customer && (
          <p className="mb-6 flex gap-3 rounded-md bg-white p-4 text-sm">
            <Info className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden="true" />
            <span>
              Booking as a guest.{" "}
              <Link href={`/account/login?next=${encodeURIComponent(`/book-a-service${wanted ? `?service=${wanted}` : ""}`)}`} className="font-semibold text-forest underline underline-offset-4">Sign in</Link>{" "}
              to use saved addresses and see all your bookings in one place.
            </span>
          </p>
        )}
        {days.length === 0 ? (
          <div className="panel max-w-2xl p-6">
            <h2 className="text-2xl">Online booking is not open right now</h2>
            <p className="mt-2 text-stone">Please contact us with the service you need, your area and a preferred date.</p>
            <div className="mt-5"><ContactOptions topic="booking" /></div>
          </div>
        ) : (
          <BookingForm
            services={services}
            initialServiceId={initial}
            days={days}
            customer={customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null}
            saved={saved}
          />
        )}
      </div>
    </>
  );
}
