import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InterimPage } from "@/components/ui/InterimPage";
import { PageHeader } from "@/components/ui/PageHeader";
import { pageMeta } from "@/lib/content";
import { db } from "@/lib/db";

export const generateMetadata = (): Promise<Metadata> => pageMeta("projects");

// Projects are managed in Admin > Website content > Projects.
// Only real, completed projects will be published here.
export default async function ProjectsPage() {
  const projects = await db.project.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { completedOn: "desc" }, { id: "desc" }],
    include: { images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1 } },
  });
  if (projects.length > 0) {
    return (
      <>
        <PageHeader title="Projects" intro="Residential and commercial interiors, installations and cleaning work." crumbs={[{ label: "Projects" }]} />
        <ul className="container-site grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.slug}`} className="group block">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-card bg-ivory-deep">
                  {p.images[0] && <Image src={p.images[0].url} alt={p.images[0].alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
                </span>
                <span className="mt-4 block font-display text-2xl font-semibold text-forest-deep group-hover:underline underline-offset-4">{p.title}</span>
                <span className="mt-1 block text-sm text-stone">{[p.category, p.location].filter(Boolean).join(", ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <InterimPage
      title="Projects"
      intro="Residential and commercial interiors, installations and cleaning work."
      heading="Our project gallery is being prepared"
      text="We are photographing completed work to show here, with before-and-after images and the materials used. Ask us for examples of similar projects in the meantime."
      links={[
        { label: "Our services", href: "/services" },
        { label: "Request a quote", href: "/request-a-quote" },
      ]}
    />
  );
}
