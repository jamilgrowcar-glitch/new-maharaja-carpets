"use client";

import { useEffect, useRef } from "react";

/** "Saved" message at the top of a long form. Comes into view after every save (`stamp` is new each time). */
export function SavedNote({ stamp, children }: { stamp: string; children: React.ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center" });
  }, [stamp]);
  return (
    <p ref={ref} role="status" className="mt-4 scroll-my-24 rounded-md border border-forest/30 bg-white p-3 text-sm text-forest-deep">{children}</p>
  );
}
