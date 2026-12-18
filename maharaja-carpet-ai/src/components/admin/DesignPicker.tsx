"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { setDesignAction, type DesignState } from "@/actions/admin-design";
import { FormMessage } from "@/components/forms/Field";
import type { DESIGNS, DesignId } from "@/lib/designs";

/** All website designs side by side. One click on "Use this design" changes the public website. */
export function DesignPicker({ designs, current }: { designs: typeof DESIGNS; current: DesignId }) {
  const [state, action, pending] = useActionState<DesignState, FormData>(setDesignAction, null);
  const groups = [
    { title: "3D designs", text: "A 3D scene plays while visitors scroll. On browsers without 3D they see a still picture and the same links.", list: designs.filter((d) => "film" in d) },
    { title: "Photo designs", text: "Photos and drawings, without 3D. They load fastest.", list: designs.filter((d) => !("film" in d)) },
  ];
  return (
    <form action={action}>
      <FormMessage state={state} />
      {groups.map((g) => (
      <section key={g.title} aria-label={g.title} className="mt-8">
      <h2 className="text-2xl">{g.title}</h2>
      <p className="mt-1 text-sm text-stone">{g.text}</p>
      <ul className="mt-4 grid gap-6 md:grid-cols-2">
        {g.list.map((d) => {
          const active = d.id === current;
          return (
            <li key={d.id} className={`panel flex flex-col overflow-hidden ${active ? "ring-2 ring-forest" : ""}`}>
              <div className="relative border-b border-ivory-deep bg-ivory-deep">
                {/* Small ready-made pictures of the real homepage in this design. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/design-previews/${d.id}-computer.webp`} alt={`Homepage in the design ${d.name} on a computer`} width={960} height={600} loading="lazy" className="aspect-[8/5] w-full object-cover object-top" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/design-previews/${d.id}-phone.webp`} alt="" width={300} height={600} loading="lazy" className="absolute bottom-3 right-3 aspect-[1/2] w-[17%] rounded-md border-2 border-white object-cover object-top shadow-lg" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-2xl">{d.name}</h3>
                <p className="mt-1 text-sm text-stone">{d.look}</p>
                <p className="mb-4 mt-2 text-sm"><span className="font-semibold">Good for:</span> {d.best}</p>
                {active ? (
                  <p className="mt-auto inline-flex min-h-11 items-center gap-2 font-semibold text-forest"><Check className="size-5" aria-hidden="true" /> On your website now</p>
                ) : (
                  <button type="submit" name="design" value={d.id} disabled={pending} className="btn btn-primary mt-auto self-start disabled:opacity-60" aria-label={`Use this design: ${d.name}`}>
                    {pending ? "Please wait…" : "Use this design"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      </section>
      ))}
    </form>
  );
}
