import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { DeleteServiceThing, ServiceCategoryForm } from "@/components/admin/ServiceForms";

export const metadata: Metadata = { title: "Service category" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function ServiceCategoryPage({ params, searchParams }: Props) {
  await requireStaff("services.edit");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = id === "new" ? null : await db.serviceCategory.findUnique({ where: { id: Number(id) || 0 }, include: { services: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, isActive: true } } } });
  if (id !== "new" && !c) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/admin/services" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Services</Link>
      <h1 className="mt-3 text-4xl">{c ? c.name : "New service category"}</h1>
      {sp.created && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Category created. Now add its services.</p>}
      {!c && <p className="mt-2 text-sm text-stone">New categories use a simple booking form that asks “What do you need?”. The built-in categories ask questions specific to their service.</p>}
      <section className="panel mt-6 p-6">
        <ServiceCategoryForm
          initial={{
            id: c?.id, name: c?.name ?? "", slug: c?.slug ?? "", division: c?.division ?? "cleaning", summary: c?.summary ?? "", description: c?.description ?? "",
            sortOrder: c?.sortOrder ?? 0, isActive: c?.isActive ?? true, seoTitle: c?.seoTitle ?? "", seoDescription: c?.seoDescription ?? "",
          }}
        />
      </section>
      {c && (
        <section className="panel mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl">Services ({c.services.length})</h2>
            <Link href={`/admin/services/new?category=${c.id}`} className="btn btn-outline btn-sm"><Plus className="size-4" aria-hidden="true" /> Add service</Link>
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {c.services.map((s) => <li key={s.id}><Link href={`/admin/services/${s.id}`} className="text-forest underline">{s.name}</Link>{!s.isActive && " (hidden)"}</li>)}
          </ul>
          {c.services.length === 0 && <div className="mt-5 border-t border-ivory-deep pt-5"><DeleteServiceThing id={c.id} kind="category" /></div>}
        </section>
      )}
    </div>
  );
}
