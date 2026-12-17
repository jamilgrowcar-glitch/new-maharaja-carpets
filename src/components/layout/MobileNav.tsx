"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, X, ChevronDown, Search } from "lucide-react";
import type { NavItem } from "./nav-model";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

type Props = { items: NavItem[]; whatsappHref: string | null; phone: string };

/** Slide-in menu for phones and tablets. */
export function MobileNav({ items, whatsappHref, phone }: Props) {
  const [open, setOpen] = useState(false);
  // The drawer is rendered outside the header (a "portal") so the sticky, blurred header
  // cannot trap it: it must cover the whole screen, not just the header. It goes into the
  // page frame, where the colours of the chosen website design apply.
  const [frame, setFrame] = useState<Element | null>(null);
  useEffect(() => setFrame(document.querySelector("[data-design]") ?? document.body), []);
  const pathname = usePathname();
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-11 place-items-center rounded-full text-forest-deep hover:bg-ivory-deep"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        <Menu className="size-6" aria-hidden="true" />
      </button>

      {frame && createPortal(<>
      <div
        className={`fixed inset-0 z-50 bg-forest-deep/50 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        inert={!open}
        className={`fixed inset-y-0 right-0 z-50 flex w-[min(24rem,92vw)] flex-col bg-ivory shadow-2xl transition-[transform,visibility] duration-300 ${open ? "visible translate-x-0" : "invisible translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-ivory-deep px-5 py-3">
          <span className="font-display text-2xl font-semibold text-forest-deep">Menu</span>
          <button
            ref={closeBtn}
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-11 place-items-center rounded-full hover:bg-ivory-deep"
            aria-label="Close menu"
          >
            <X className="size-6" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <form action="/search" role="search" className="relative">
            <label htmlFor="mobile-search" className="sr-only">Search products and services</label>
            <input
              id="mobile-search"
              name="q"
              type="search"
              placeholder="Search products and services"
              className="h-12 w-full rounded-full border border-ivory-deep bg-white pl-4 pr-12 text-base outline-none focus:border-forest"
            />
            <button type="submit" className="absolute right-1 top-1 grid size-10 place-items-center rounded-full text-forest" aria-label="Search">
              <Search className="size-5" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/book-a-service" className="btn btn-primary">Book a Service</Link>
            <Link href="/request-a-quote" className="btn btn-outline">Get a Quote</Link>
          </div>

          <ul className="mt-4 flex gap-5 text-sm font-semibold text-forest">
            <li><Link href="/account" className="inline-flex min-h-11 items-center">My account</Link></li>
            <li><Link href="/wishlist" className="inline-flex min-h-11 items-center">Wishlist</Link></li>
          </ul>

          <ul className="mt-2 divide-y divide-ivory-deep">
            {items.map((item) =>
              item.panel ? (
                <li key={item.key}>
                  <details className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between py-2 font-medium text-forest-deep [&::-webkit-details-marker]:hidden">
                      {item.label}
                      <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <ul className="pb-3 pl-3">
                      <li>
                        <Link href={item.panel.viewAll.href} className="block py-2 text-sm font-semibold text-forest">
                          {item.panel.viewAll.label}
                        </Link>
                      </li>
                      {item.panel.columns
                        .filter((c) => c.title)
                        .map((c) => (
                          <li key={c.href}>
                            <Link href={c.href} className="block py-2 text-sm text-charcoal">{c.title}</Link>
                          </li>
                        ))}
                    </ul>
                  </details>
                </li>
              ) : (
                <li key={item.key}>
                  <Link href={item.href} className="flex min-h-12 items-center py-2 font-medium text-forest-deep">
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>

        {(whatsappHref || phone) && (
          <div className="border-t border-ivory-deep px-5 py-4">
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="btn btn-gold w-full">
                <WhatsAppIcon /> Chat on WhatsApp
              </a>
            )}
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-2 block text-center text-sm text-stone">
                Call {phone}
              </a>
            )}
          </div>
        )}
      </div>
      </>, frame)}
    </div>
  );
}
