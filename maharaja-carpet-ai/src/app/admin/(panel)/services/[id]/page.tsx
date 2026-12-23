import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { paiseToRupeesInput } from "@/lib/money";
import { DeleteServiceThing, ServiceForm } from "@/components/admin/ServiceForms";

export const metadata: Metadata = { title: "Service" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; category?: string }> };

/** Edit a service ("new" creates one). */
export default async function ServicePage({ params, searchParams }: Props) {
  await requireStaff("services.edit");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [s, categories] = await Promise.all([
    id === "new" ? null : db.service.findUnique({ where: { id: Number(id) || 0 }, include: { category: true, _count: { select: { bookings: true } } } }),
    db.serviceCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (id !== "new" && !s) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/admin/services" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Services</Link>
      <h1 className="mt-3 text-4xl">{s ? s.name : "New service"}</h1>
      {s && <p className="mt-1 text-sm text-stone">{s.category.name} · {s._count.bookings} bookings · <Link href={`/book-a-service?service=${s.slug}`} className="underline" target="_blank">booking form</Link></p>}
      {sp.created && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Service created.</p>}
      <section className="panel mt-6 p-6">
        <ServiceForm
          initial={{
            id: s?.id, name: s?.name ?? "", slug: s?.slug ?? "", categoryId: s?.categoryId ?? (Number(sp.category) || ""), summary: s?.summary ?? "",
            bookingMode: s?.bookingMode ?? "book", startingPrice: paiseToRupeesInput(s?.startingPricePaise ?? null), sortOrder: s?.sortOrder ?? 0, isActive: s?.isActive ?? true,
          }}
          categories={categories}
        />
      </section>
      {s && (
        <section className="panel mt-6 p-6">
          <h2 className="font-sans text-base font-semibold text-forest-deep">Delete</h2>
          <p className="mt-1 text-sm text-stone">Only services with no bookings can be deleted. Otherwise untick “Show on website”.</p>
          <div className="mt-3"><DeleteServiceThing id={s.id} kind="service" /></div>
        </section>
      )}
    </div>
  );
}
