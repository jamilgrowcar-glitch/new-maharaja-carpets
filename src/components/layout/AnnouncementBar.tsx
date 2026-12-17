"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Announcement = { id: number; message: string; linkUrl: string | null };

/** Thin bar above the header. Rotates through active messages every 6 seconds. */
export function AnnouncementBar({ items }: { items: Announcement[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [items.length, paused]);

  if (items.length === 0) return null;
  // The list can get shorter while the page is open (an offer ends).
  const item = items[index % items.length];

  return (
    <div
      className="announcement bg-forest-deep text-ivory"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-site flex min-h-9 items-center justify-center py-1.5 text-center text-[0.82rem]" aria-live="polite">
        {item.linkUrl ? (
          <Link href={item.linkUrl} className="underline-offset-4 hover:underline">
            {item.message}
          </Link>
        ) : (
          <span>{item.message}</span>
        )}
      </div>
    </div>
  );
}
