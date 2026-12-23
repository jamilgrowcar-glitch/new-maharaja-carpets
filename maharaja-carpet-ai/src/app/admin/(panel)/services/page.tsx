import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Services" };

const DIVISION: Record<string, string> = { flooring: "Flooring, blinds and carpets", installation: "Installation and interiors", furniture: "Furniture repair", cleaning: "Cleaning" };

type Props = { searchParams: Promise<{ deleted?: string }> };

export default async function ServicesAdmin({ searchParams }: Props) {
  await requireStaff("services.edit");
  const { deleted } = await searchParams;
  const cats = await db.serviceCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { services: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { bookings: true } } } } },
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Services</h1>
          <p className="mt-1 text-stone">The services customers can book or request a quotation for. Time slots and booking days are under Bookings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/services/categories/new" className="btn btn-outline btn-sm"><Plus className="size-4" aria-hidden="true" /> New category</Link>
          <Link href="/admin/services/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New service</Link>
        </div>
      </div>
      {deleted && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Deleted.</p>}

      <div className="mt-6 space-y-6">
        {cats.map((c) => (
          <section key={c.id} className="panel stack-wrap overflow-x-auto" aria-labelledby={`sc-${c.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-deep px-4 py-3">
              <h2 id={`sc-${c.id}`} className="font-sans text-base font-semibold">
                <Link href={`/admin/services/categories/${c.id}`} className="text-forest underline underline-offset-4">{c.name}</Link>
                <span className="ml-2 text-xs font-normal text-stone">{DIVISION[c.division] ?? c.division}{!c.isActive && " · hidden"}</span>
              </h2>
              <Link href={`/services/${c.slug}`} className="text-xs text-stone hover:text-forest hover:underline" target="_blank">View on site</Link>
            </div>
            {c.services.length === 0 ? (
              <p className="px-4 py-4 text-sm text-stone">No services yet.</p>
            ) : (
              <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Ordered by", "Starting price", "Bookings")}>
                <thead className="text-xs uppercase tracking-wide text-stone">
                  <tr>
                    <th scope="col" className="px-4 py-2">Service</th>
                    <th scope="col" className="px-4 py-2">Ordered by</th>
                    <th scope="col" className="px-4 py-2">Starting price</th>
                    <th scope="col" className="px-4 py-2">Bookings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-deep">
                  {c.services.map((s) => (
                    <tr key={s.id} className={s.isActive ? "" : "text-stone"}>
                      <td className="px-4 py-2">
                        <Link href={`/admin/services/${s.id}`} className="font-medium text-forest underline-offset-4 hover:underline">{s.name}</Link>
                        {!s.isActive && <span className="text-xs"> · hidden</span>}
                      </td>
                      <td className="px-4 py-2">{s.bookingMode === "quote" ? "Site visit + quote" : "Booking"}</td>
                      <td className="px-4 py-2">{s.startingPricePaise != null ? formatINR(s.startingPricePaise) : "–"}</td>
                      <td className="px-4 py-2">{s._count.bookings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
