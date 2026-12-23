import type { ReactNode } from "react";
import Link from "next/link";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { categoryPhoto } from "@/lib/category-photos";

type Item = { name: string; slug: string; icon?: ReactNode };

/** Category links for the shop pages: photo tiles where a fitting photo exists, text links for the rest. */
export function CategoryTiles({ label, items }: { label: string; items: Item[] }) {
  const withPhoto = items.filter((c) => categoryPhoto(c.slug));
  const plain = items.filter((c) => !categoryPhoto(c.slug));

  return (
    <nav aria-label={label} className="border-b border-ivory-deep bg-white">
      <div className="container-site py-5">
        {withPhoto.length > 0 && (
          <>
            <ul className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] sm:gap-4">
              {withPhoto.map((c) => (
                <li key={c.slug} className="w-32 shrink-0 sm:w-40">
                  <Link href={`/shop/${c.slug}`} className="group block text-[0.9rem] font-medium leading-snug hover:text-forest">
                    <span className="relative mb-2 block aspect-[4/3] overflow-hidden rounded-card bg-ivory-deep">
                      <ProductPhoto src={categoryPhoto(c.slug)!} alt="" sizes="160px" className="transition-transform duration-500 group-hover:scale-[1.03]" />
                    </span>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[0.78rem] text-stone">Example photos. Ask us for pictures of the exact item.</p>
          </>
        )}
        {plain.length > 0 && (
          <ul className={`flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] ${withPhoto.length > 0 ? "mt-4" : ""}`}>
            {plain.map((c) => (
              <li key={c.slug} className="shrink-0">
                <Link href={`/shop/${c.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-ivory-deep px-4 text-[0.9rem] hover:border-forest hover:text-forest">
                  {c.icon}
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
