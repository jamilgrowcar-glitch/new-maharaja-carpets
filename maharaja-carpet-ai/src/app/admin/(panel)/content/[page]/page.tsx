import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { getContent } from "@/lib/content";
import { CONTENT_GROUPS } from "@/lib/content-defs";
import { ContentTabs } from "@/components/admin/ContentTabs";
import { ContentForm } from "@/components/admin/ContentForms";

export const metadata: Metadata = { title: "Website content" };

export default async function ContentPage({ params }: { params: Promise<{ page: string }> }) {
  await requireStaff("content.edit");
  const { page } = await params;
  const group = CONTENT_GROUPS.find((g) => g.id === page);
  if (!group) notFound();
  const t = await getContent();
  const values = Object.fromEntries(group.sections.flatMap((s) => s.fields).map((f) => [f.key, t(f.key)]));
  return (
    <div>
      <h1 className="text-4xl">Website content</h1>
      <ContentTabs current={group.id} />
      <p className="my-6 text-stone">{group.intro} <Link href={group.path} target="_blank" className="text-forest underline">View the page</Link></p>
      <ContentForm key={group.id} group={group} values={values} />
    </div>
  );
}