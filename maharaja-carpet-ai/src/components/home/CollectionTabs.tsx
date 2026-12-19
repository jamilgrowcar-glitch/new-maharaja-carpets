"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Tab = { key: string; label: string; href: string; linkLabel: string; content: React.ReactNode };

/**
 * Tabs for the homepage collections (office furniture, sofas, flooring...).
 * Follows the standard keyboard pattern: arrow keys move between tabs.
 */
export function CollectionTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = (i: number) => {
    const n = (i + tabs.length) % tabs.length;
    setActive(n);
    refs.current[n]?.focus();
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Collections"
        className="-mx-5 flex gap-1 overflow-x-auto border-b border-ivory-deep px-5 [scrollbar-width:none] md:mx-0 md:px-0"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") focusTab(active + 1);
          if (e.key === "ArrowLeft") focusTab(active - 1);
          if (e.key === "Home") focusTab(0);
          if (e.key === "End") focusTab(tabs.length - 1);
        }}
      >
        {tabs.map((t, i) => (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={i === active}
            aria-controls={`panel-${t.key}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={`relative shrink-0 whitespace-nowrap px-4 py-3 text-[0.95rem] font-medium transition-colors ${
              i === active ? "text-forest-deep after:absolute after:inset-x-3 after:bottom-[-1px] after:h-0.5 after:bg-gold" : "text-stone hover:text-forest"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tabs.map((t, i) => (
        <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={i !== active} className="pt-8">
          {t.content}
          <div className="mt-8">
            <Link href={t.href} className="btn btn-outline">{t.linkLabel}</Link>
          </div>
        </div>
      ))}
    </div>
  );
}
