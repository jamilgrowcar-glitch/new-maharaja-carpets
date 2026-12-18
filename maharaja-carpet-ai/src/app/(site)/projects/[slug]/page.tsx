import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { RichText } from "@/components/ui/RichText";
import { db } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };

const getProject = cache((slug: string) => db.project.findFirst({ where: { slug, isPublished: true }, include: { images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProject((await params).slug);
  if (!p) return {};
  const description = p.summary || p.description.slice(0, 155);
  return { title: p.title, description, alternates: { canonical: `/projects/${p.slug}` }, openGraph: { title: p.title, description, images: p.images[0] ? [p.images[0].url] : [] } };
}

export default async function ProjectPage({ params }: Props) {
  const p = await getProject((await params).slug);
  if (!p) notFound();
  const when = p.completedOn ? new Date(`${p.completedOn}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) : "";
  const groups = [
    { title: "Before", images: p.images.filter((i) => i.kind === "before") },
    { title: "After", images: p.images.filter((i) => i.kind === "after") },
    { title: p.images.some((i) => i.kind !== "photo") ? "More photos" : "Photos", images: p.images.filter((i) => i.kind === "photo") },
  ].filter((g) => g.images.length > 0);
  return (
    <>
      <WhatsAppFloat topic="project" about={p.title} />
      <PageHeader title={p.title} intro={p.summary} crumbs={[{ label: "Projects", href: "/projects" }, { label: p.title }]} />
      <div className="container-site space-y-12 py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <RichText className="measure" text={p.description} />
          <aside className="self-start rounded-card bg-white p-8">
            <dl className="space-y-3">
              {([["Work", p.category], ["Place", p.location], ["Completed", when]] as const).filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt className="text-sm text-stone">{k}</dt><dd className="font-semibold text-forest-deep">{v}</dd></div>
              ))}
            </dl>
            <Link href="/request-a-quote" className="btn btn-primary mt-6">Ask for similar work</Link>
          </aside>
        </div>
        {groups.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h2 className="text-3xl">{g.title}</h2>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2">
              {g.images.map((i) => (
                <li key={i.id} className="relative aspect-[4/3] overflow-hidden rounded-card bg-ivory-deep">
                  <Image src={i.url} alt={i.alt} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}