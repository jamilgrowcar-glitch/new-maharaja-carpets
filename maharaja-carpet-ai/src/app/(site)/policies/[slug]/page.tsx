import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InterimPage } from "@/components/ui/InterimPage";
import { PageHeader } from "@/components/ui/PageHeader";
import { RichText } from "@/components/ui/RichText";
import { getContent } from "@/lib/content";
import { POLICIES as policies } from "@/lib/content-defs";

type Props = { params: Promise<{ slug: string }> };
const isPolicy = (s: string): s is keyof typeof policies => s in policies;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isPolicy(slug)) return {};
  const written = (await getContent())(`policy.${slug}`);
  // An unwritten policy page has nothing for search engines yet.
  return { title: policies[slug], alternates: { canonical: `/policies/${slug}` }, ...(written ? {} : { robots: { index: false, follow: true } }) };
}

// The text is written in Admin > Website content > Policies. Until then the page says so plainly.
export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  if (!isPolicy(slug)) notFound();
  const text = (await getContent())(`policy.${slug}`);
  if (text) {
    return (
      <>
        <PageHeader title={policies[slug]} crumbs={[{ label: policies[slug] }]} />
        <div className="container-site py-14"><RichText className="measure" text={text} /></div>
      </>
    );
  }
  return (
    <InterimPage
      title={policies[slug]}
      heading="This policy is being finalised"
      text={`Our ${policies[slug].toLowerCase()} will be published here shortly. If you have a question about it before then, please contact us.`}
    />
  );
}
