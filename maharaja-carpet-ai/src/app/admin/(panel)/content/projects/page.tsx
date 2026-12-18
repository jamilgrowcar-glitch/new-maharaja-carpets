import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ContentTabs } from "@/components/admin/ContentTabs";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await requireStaff("content.edit");
  const { deleted } = await searchParams;
  const projects = await db.project.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "desc" }], include: { _count: { select: { images: true } } } });
  return (
    <div>
      <h1 className="text-4xl">Website content</h1>
      <ContentTabs current="projects" />
      {deleted && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Project deleted.</p>}
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <p className="text-stone">Your completed work, with before-and-after photos. Publish only real projects, with the customer&apos;s agreement.</p>
        <Link href="/admin/content/projects/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New project</Link>
      </div>
      <div className="panel mt-4 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Kind", "Photos", "Status")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr><th scope="col" className="px-4 py-3">Project</th><th scope="col" className="px-4 py-3">Kind</th><th scope="col" className="px-4 py-3">Photos</th><th scope="col" className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {projects.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3"><Link href={`/admin/content/projects/${p.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{p.title}</Link>{p.location && <span className="block text-xs text-stone">{p.location}</span>}</td>
                <td className="px-4 py-3">{p.category || "–"}</td>
                <td className="px-4 py-3">{p._count.images}</td>
                <td className="px-4 py-3">{p.isPublished ? "Published" : <span className="text-stone">Not published</span>}</td>
              </tr>
            ))}
            {projects.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-stone">No projects yet. Until one is published, the page says the gallery is being prepared.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}