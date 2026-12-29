import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd } from "@/components/ui/JsonLd";
import { breadcrumbData } from "@/lib/seo";

type Crumb = { label: string; href?: string };

/** Title block at the top of inner pages, with breadcrumbs. */
export function PageHeader({ title, intro, crumbs = [] }: { title: string; intro?: string; crumbs?: Crumb[] }) {
  const trail: Crumb[] = [{ label: "Home", href: "/" }, ...crumbs];
  return (
    <div className="page-header border-b border-ivory-deep bg-white">
      {trail.length > 1 && <JsonLd data={breadcrumbData(trail)} />}
      <div className="container-site py-10 md:py-14">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-stone">
            {trail.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5" aria-hidden="true" />}
                {c.href && i < trail.length - 1 ? (
                  <Link href={c.href} className="hover:text-forest hover:underline underline-offset-4">{c.label}</Link>
                ) : (
                  <span aria-current={i === trail.length - 1 ? "page" : undefined}>{c.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="mt-4 text-4xl md:text-6xl">{title}</h1>
        {intro && <p className="measure mt-4 text-lg text-stone">{intro}</p>}
      </div>
    </div>
  );
}
