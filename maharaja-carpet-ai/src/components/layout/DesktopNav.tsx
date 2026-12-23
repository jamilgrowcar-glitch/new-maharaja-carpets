"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { NavItem } from "./nav-model";

/**
 * Main navigation row (large screens). Items with a panel open on hover,
 * on click, or with the keyboard (Enter/Space), and close with Escape.
 */
export function DesktopNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const pathname = usePathname();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // Close menus when the page changes.
  useEffect(() => setOpen(null), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const openSoon = (key: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(key);
  };
  const closeSoon = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 160);
  };

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav ref={navRef} aria-label="Main" className="relative hidden border-t border-ivory-deep lg:block" onMouseLeave={closeSoon}>
      <ul className="container-site flex items-center justify-between">
        {items.map((item) => {
          const active = isActive(item.href);
          const base =
            "relative flex h-12 items-center gap-1 whitespace-nowrap text-[0.84rem] font-medium xl:text-[0.9rem] transition-colors hover:text-forest " +
            (active ? "text-forest after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-gold" : "text-charcoal");

          if (!item.panel) {
            return (
              <li key={item.key} onMouseEnter={() => setOpen(null)}>
                <Link href={item.href} className={base} aria-current={pathname === item.href ? "page" : undefined}>
                  {item.label}
                </Link>
              </li>
            );
          }

          const expanded = open === item.key;
          return (
            <li key={item.key} onMouseEnter={() => openSoon(item.key)}>
              <button
                type="button"
                className={base}
                aria-expanded={expanded}
                aria-controls={`menu-${item.key}`}
                onClick={() => setOpen(expanded ? null : item.key)}
              >
                {item.label}
                <ChevronDown className={`hidden size-3.5 transition-transform xl:block ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      {items.map((item) =>
        item.panel ? (
          <div
            key={item.key}
            id={`menu-${item.key}`}
            hidden={open !== item.key}
            onMouseEnter={() => openSoon(item.key)}
            className="nav-panel absolute inset-x-0 top-full z-40 border-t border-ivory-deep bg-white shadow-[0_24px_40px_-24px_rgba(31,57,42,0.35)]"
          >
            <div className="container-site py-8">
              <div className="grid grid-cols-4 gap-x-10 gap-y-8 xl:grid-cols-5">
                {item.panel.columns.map((col, i) => (
                  <div key={`${col.href}-${i}`}>
                    {col.title ? (
                      <Link href={col.href} className="font-display text-xl font-semibold text-forest-deep hover:text-forest">
                        {col.title}
                      </Link>
                    ) : (
                      <span className="block h-7" aria-hidden="true" />
                    )}
                    <ul className="mt-3 space-y-1.5">
                      {col.links.map((l) => (
                        <li key={l.href}>
                          <Link href={l.href} className="text-[0.9rem] text-stone hover:text-forest hover:underline underline-offset-4">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mt-8 flex items-center gap-4 text-gold">
                <div className="dimension-line flex-1" />
                <Link href={item.panel.viewAll.href} className="text-sm font-semibold text-forest hover:underline underline-offset-4">
                  {item.panel.viewAll.label}
                </Link>
              </div>
            </div>
          </div>
        ) : null,
      )}
    </nav>
  );
}
