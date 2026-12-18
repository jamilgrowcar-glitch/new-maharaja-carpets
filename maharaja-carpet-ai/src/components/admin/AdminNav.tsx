"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Boxes, CalendarDays, ChevronDown, CreditCard, ExternalLink, FileSignature, FileText, FolderTree, LayoutDashboard, Megaphone, Menu, MessageSquareQuote, Package, Palette,
  ScrollText, Search, Settings, ShoppingBag, Sparkles, Tag, TicketPercent, UserCog, UserRound, Users, Wrench, X,
} from "lucide-react";

const ICONS: Record<string, typeof Package> = {
  "/admin": LayoutDashboard, "/admin/orders": ShoppingBag, "/admin/bookings": CalendarDays, "/admin/quotes": MessageSquareQuote,
  "/admin/payments": CreditCard, "/admin/customers": Users, "/admin/products": Package, "/admin/inventory": Boxes,
  "/admin/categories": FolderTree, "/admin/brands": Tag, "/admin/coupons": TicketPercent, "/admin/campaigns": Megaphone, "/admin/services": Wrench, "/admin/design": Palette, "/admin/content": FileText, "/admin/seo": Search,
  "/admin/reports": BarChart3, "/admin/staff": UserCog, "/admin/settings": Settings, "/admin/activity": ScrollText, "/admin/account": UserRound,
  "/admin/ai": Sparkles, "/admin/quotation": FileSignature,
};

/** A link, or a section with its own pages ("Quotation Management"). */
export type AdminLink = { href: string; label: string; pages?: { href: string; label: string }[] };

const isCurrent = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

const HISTORY = "/admin/quotation/history";
/** Single quotations (/admin/quotation/12) belong to the history. */
const currentPage = (path: string, pages: { href: string }[], section: string) =>
  path === section ? section : (pages.find((p) => p.href !== section && isCurrent(path, p.href))?.href ?? (/^\/admin\/quotation\/\d+/.test(path) ? HISTORY : ""));

function Section({ link, itemClass, wide }: { link: AdminLink; itemClass: string; wide: boolean }) {
  const path = usePathname();
  const inside = isCurrent(path, link.href);
  const [open, setOpen] = useState(inside);
  const [was, setWas] = useState(inside);
  // Opens by itself when you come to one of its pages; closing it by hand is still possible.
  if (was !== inside) {
    setWas(inside);
    setOpen(inside);
  }
  const current = inside ? currentPage(path, link.pages!, link.href) : "";
  const id = `nav-${wide ? "m" : "s"}-${link.href.split("/").pop()}`;
  const SectionIcon = ICONS[link.href] ?? FileSignature;
  return (
    <li className={wide ? "col-span-full" : undefined}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center gap-3 rounded-md px-3 text-left text-[0.92rem] ${itemClass} ${inside ? "font-semibold text-ivory" : "text-ivory/85"} hover:bg-forest hover:text-ivory`}
      >
        <SectionIcon className="size-4 shrink-0 text-gold-soft" aria-hidden="true" /> <span className="min-w-0 flex-1">{link.label}</span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <ul id={id} hidden={!open} className={wide ? "mb-2 mt-1 grid grid-cols-2 gap-1 border-l border-gold-soft/40 pl-2 sm:grid-cols-3" : "mb-1 ml-5 border-l border-gold-soft/40 pl-2"}>
        {link.pages!.map((p) => (
          <li key={p.href}>
            <Link
              href={p.href}
              aria-current={p.href === current ? "page" : undefined}
              className={`flex items-center rounded-md px-3 py-1 text-[0.87rem] leading-snug ${itemClass} ${p.href === current ? "bg-ivory font-semibold text-forest-deep" : "text-ivory/85 hover:bg-forest hover:text-ivory"}`}
            >
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Items({ links, className, itemClass, wide = false }: { links: AdminLink[]; className: string; itemClass: string; wide?: boolean }) {
  const path = usePathname();
  return (
    <ul className={className}>
      {[...links, { href: "/admin/account", label: "My account" } as AdminLink].map((link) => {
        if (link.pages) return <Section key={link.href} link={link} itemClass={itemClass} wide={wide} />;
        const { href, label } = link;
        const Icon = ICONS[href] ?? Package;
        const current = isCurrent(path, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 text-[0.92rem] ${itemClass} ${current ? "bg-ivory font-semibold text-forest-deep" : "text-ivory/85 hover:bg-forest hover:text-ivory"}`}
            >
              <Icon className={`size-4 shrink-0 ${current ? "text-forest" : "text-gold-soft"}`} aria-hidden="true" /> {label}
            </Link>
          </li>
        );
      })}
      <li>
        <Link href="/" target="_blank" className={`flex items-center gap-3 rounded-md px-3 text-[0.92rem] text-ivory/85 hover:bg-forest hover:text-ivory ${itemClass}`}>
          <ExternalLink className="size-4 shrink-0 text-gold-soft" aria-hidden="true" /> View website
        </Link>
      </li>
    </ul>
  );
}

/** The menu down the left side on wide screens. */
export function AdminSidebarNav({ links }: { links: AdminLink[] }) {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  // On a short screen the menu scrolls: keep the current page in view.
  useEffect(() => {
    const nav = ref.current;
    const item = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !item) return;
    const n = nav.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    if (i.bottom > n.bottom) nav.scrollTop += i.bottom - n.bottom + 12;
    else if (i.top < n.top) nav.scrollTop -= n.top - i.top + 12;
  }, [path]);
  return (
    <nav ref={ref} aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-color:rgb(255_255_255/0.3)_transparent] [scrollbar-width:thin]">
      <Items links={links} className="flex flex-col gap-px" itemClass="min-h-9 [@media(max-height:820px)]:min-h-8" />
    </nav>
  );
}

/** The "Menu" button on phones, tablets and narrow windows. It opens the whole menu at once. */
export function AdminMenuButton({ links, children }: { links: AdminLink[]; children: React.ReactNode }) {
  const path = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { if (ref.current) ref.current.open = false; };
  useEffect(close, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !ref.current?.open) return;
      close();
      ref.current.querySelector("summary")?.focus();
    };
    const onPress = (e: PointerEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, []);
  return (
    <details ref={ref} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-pill border border-ivory/40 px-4 font-semibold text-ivory hover:bg-forest [&::-webkit-details-marker]:hidden">
        <Menu className="size-5 group-open:hidden" aria-hidden="true" /><X className="hidden size-5 group-open:block" aria-hidden="true" /> Menu
      </summary>
      <div className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-ivory/15 bg-forest-deep px-3 py-3 shadow-xl">
        {/* A tap on the page you are already on changes nothing, so close the menu here as well. */}
        <nav aria-label="Admin menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}>
          <Items links={links} className="grid grid-cols-2 gap-1 sm:grid-cols-3" itemClass="min-h-11" wide />
        </nav>
        {children}
      </div>
    </details>
  );
}
