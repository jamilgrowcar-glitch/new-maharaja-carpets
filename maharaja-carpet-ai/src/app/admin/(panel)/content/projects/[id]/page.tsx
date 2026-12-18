import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { DeleteProject, ProjectForm, ProjectPhotoAdd, ProjectPhotoEdit } from "@/components/admin/ContentForms";

export const metadata: Metadata = { title: "Project" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

/** Edit a project ("new" creates one). */
export default async function ProjectAdmin({ params, searchParams }: Props) {
  await requireStaff("content.edit");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const p = id === "new" ? null : await db.project.findUnique({ where: { id: Number(id) || 0 }, include: { images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } });
  if (id !== "new" && !p) notFound();
  return (
    <div className="max-w-4xl">
      <Link href="/admin/content/projects" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Projects</Link>
      <h1 className="mt-3 text-4xl">{p ? p.title : "New project"}</h1>
      {p?.isPublished && <p className="mt-1 text-sm"><Link href={`/projects/${p.slug}`} target="_blank" className="text-forest underline">View on the website</Link></p>}
      {sp.created && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Project created. Add its photos below, then tick “Published” and save.</p>}
      <section className="panel mt-6 p-6">
        <ProjectForm
          initial={{
            id: p?.id, title: p?.title ?? "", slug: p?.slug ?? "", category: p?.category ?? "", location: p?.location ?? "", completedOn: p?.completedOn ?? "",
            summary: p?.summary ?? "", description: p?.description ?? "", sortOrder: p?.sortOrder ?? 0, isPublished: p?.isPublished ?? false,
          }}
        />
      </section>
      {p && (
        <>
          <section className="panel mt-6 p-6" aria-labelledby="ph-title">
            <h2 id="ph-title" className="text-2xl">Photos ({p.images.length})</h2>
            <p className="field-hint">The first photo is used as the cover.</p>
            {p.images.length > 0 && (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {p.images.map((i) => <li key={i.id}><ProjectPhotoEdit photo={i} /></li>)}
              </ul>
            )}
            <div className="mt-6 border-t border-ivory-deep pt-6"><ProjectPhotoAdd projectId={p.id} /></div>
          </section>
          <div className="mt-6"><DeleteProject id={p.id} /></div>
        </>
      )}
    </div>
  );
}