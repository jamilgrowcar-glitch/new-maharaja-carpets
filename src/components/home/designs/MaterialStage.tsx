"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

export type Material = { label: string; href: string; room: { src: string; alt: string }; sample: string };

/** Large room photo with a tray of material samples. Touching a sample shows a room with that material. */
export function MaterialStage({ materials }: { materials: Material[] }) {
  const [active, setActive] = useState(0);
  // Room photos are loaded when their sample is touched, not all at once.
  const [seen, setSeen] = useState([0]);
  const now = materials[active];
  if (!now) return null;
  return (
    <div className="stage">
      <div className="stage-rooms">
        {materials.map((m, i) =>
          seen.includes(i) ? (
            <Image key={m.label} src={m.room.src} alt={i === active ? m.room.alt : ""} aria-hidden={i !== active} fill sizes="100vw" preload={i === 0} className={`object-cover ${i === active ? "opacity-100" : "opacity-0"}`} />
          ) : null,
        )}
      </div>
      <div className="stage-tray">
        <p aria-live="polite">
          <span className="stage-name">{now.label}</span>
          <Link href={now.href} className="underline underline-offset-4">See the range<span className="sr-only">: {now.label}</span></Link>
        </p>
        <div role="group" aria-label="Show a room with this material">
          {materials.map((m, i) => (
            <button
              key={m.label}
              type="button"
              aria-pressed={i === active}
              aria-label={m.label}
              onClick={() => {
                setActive(i);
                setSeen((s) => (s.includes(i) ? s : [...s, i]));
              }}
            >
              <Image src={m.sample} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
