import type { ReactNode } from "react";
import Link from "next/link";

type Item = { name: string; slug: string; icon?: ReactNode };

/** Category links for the shop pages. */
export function CategoryTiles({ label, items }: { label: string; items: Item[] }) {
  return (
    <nav aria-label={label} className="border-b border-ivory-deep bg-white">
      <div className="container-site py-5">
        <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {items.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link href={`/shop/${c.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-ivory-deep px-4 text-[0.9rem] hover:border-forest hover:text-forest">
                {c.icon}
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
