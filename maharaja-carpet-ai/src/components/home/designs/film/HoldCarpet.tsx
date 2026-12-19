"use client";

import { useEffect, useRef, useState } from "react";
import type { Carpet } from "./carpet";
import type { V3 } from "./engine";

const DYES: { name: string; show: string; dye?: V3 }[] = [
  { name: "Madder red", show: "#8c1f2b" }, { name: "Indigo blue", show: "#1f3a63", dye: [0.02, 0.06, 0.15] },
  { name: "Peacock green", show: "#17504a", dye: [0.015, 0.1, 0.085] }, { name: "Charcoal", show: "#413b38", dye: [0.075, 0.062, 0.055] },
];
const TURN = [-38, 55] as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A 3D carpet the visitor can turn, roll up and dye. Hidden in browsers without 3D. */
export function HoldCarpet() {
  const [roll, setRoll] = useState(62), [turn, setTurn] = useState(24), [dye, setDye] = useState(0), [shown, setShown] = useState(true);
  const view = useRef<HTMLDivElement>(null), want = useRef({ roll: 0.62, turn: 24, lift: 27, tint: 0, colour: [1, 1, 1] as V3 }), wake = useRef(() => {});

  useEffect(() => {
    Object.assign(want.current, { roll: roll / 100, turn, tint: DYES[dye].dye ? 1 : 0 });
    if (DYES[dye].dye) want.current.colour = DYES[dye].dye;
    wake.current();
  }, [roll, turn, dye]);

  useEffect(() => {
    const box = view.current!, still = matchMedia("(prefers-reduced-motion: reduce)"), now = { roll: 0.62, turn: 24, lift: 27, tint: 0 };
    let carpet: Carpet | undefined, quality: { scale: number; frame: (ms: number) => void } | undefined, id = 0, last = 0, seen = false, asked = false, gone = false;
    const frame = (time: number) => {
      id = 0;
      const dt = last ? time - last : 16.7, k = still.matches ? 1 : 1 - Math.pow(0.86, Math.min(dt, 100) / 16.667), w = box.clientWidth, h = box.clientHeight;
      last = time; quality!.frame(dt);
      let moving = false;
      for (const n of ["roll", "turn", "lift", "tint"] as const) { const d = want.current[n] - now[n]; if (Math.abs(d) < (n === "turn" || n === "lift" ? 0.02 : 0.0006)) now[n] = want.current[n]; else { now[n] += d * k; moving = true; } }
      const tall = h > w * 0.9, a = (now.turn * Math.PI) / 180, l = (now.lift * Math.PI) / 180, r = tall ? 4.1 : 3.35, W = Math.max(w, (h * 16) / 9), H = (W * 9) / 16;
      carpet!.resize(w, h, quality!.scale);
      carpet!.draw({ cam: { pos: [Math.sin(a) * Math.cos(l) * r, Math.sin(l) * r, -1 + Math.cos(a) * Math.cos(l) * r], tgt: [0, 0, -1], f: tall ? 0.6 : 0.82, sx: tall ? 0 : 0.07, sy: tall ? -0.07 : -0.075 }, box: { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }, vw: w, vh: h, unrolled: now.roll, day: 0.55, pile: 0, tint: want.current.colour, tintAmount: now.tint });
      if (moving && seen) id = requestAnimationFrame(frame); else last = 0;
    };
    const go = () => { if (!id && seen && carpet) id = requestAnimationFrame(frame); };
    wake.current = go;
    const near = new IntersectionObserver((e) => {
      seen = e[e.length - 1].isIntersecting;
      if (seen && !asked) {
        asked = true;
        const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); box.replaceChildren(canvas);
        canvas.addEventListener("webglcontextlost", () => { if (!gone) setShown(false); });
        Promise.all([import("./carpet"), import("./run")]).then(async ([c, r]) => { const made = await c.carpet(canvas); if (gone) return made.stop(); carpet = made; quality = new r.Quality(); go(); }).catch(() => { if (!gone) setShown(false); });
      }
      go();
    }, { rootMargin: "60% 0px" });
    near.observe(box);
    const size = new ResizeObserver(go); size.observe(box);
    return () => { gone = true; near.disconnect(); size.disconnect(); cancelAnimationFrame(id); carpet?.stop(); };
  }, []);

  const from = useRef<{ x: number; y: number; turn: number; lift: number } | null>(null);
  const fill = (v: number, min: number, max: number) => ({ "--v": `${(100 * (v - min)) / (max - min)}%` }) as React.CSSProperties;
  return (
    <section id="hold" aria-labelledby="hold-title" className="hold" hidden={!shown}>
      <div className="hold-head">
        <h2 id="hold-title">Take hold of it</h2>
        <p>Drag the carpet to walk around it. Roll it up, lay it out, and try another colour.</p>
      </div>
      <div
        ref={view} className="hold-view" role="img" aria-label="3D carpet. The controls below turn it, roll it and change its colour."
        onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, turn, lift: want.current.lift }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const f = from.current; if (!f) return; if (e.pointerType === "mouse") want.current.lift = clamp(f.lift + (e.clientY - f.y) * 0.16, 12, 72); setTurn(clamp(f.turn - (e.clientX - f.x) * 0.22, ...TURN)); wake.current(); }}
        onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
      />
      <div className="hold-tools">
        <label>Roll up or lay out<input type="range" min="0" max="100" value={roll} style={fill(roll, 0, 100)} onChange={(e) => setRoll(Number(e.target.value))} /></label>
        <label>Walk around<input type="range" min={TURN[0]} max={TURN[1]} value={Math.round(turn)} style={fill(turn, ...TURN)} onChange={(e) => setTurn(Number(e.target.value))} /></label>
        <fieldset>
          <legend>Carpet colour</legend>
          {DYES.map((c, i) => <label key={c.name}><input type="radio" name="dye" checked={dye === i} onChange={() => setDye(i)} aria-label={c.name} /><span style={{ background: c.show }} /></label>)}
        </fieldset>
        <p>This 3D carpet shows the idea. Real carpets, sizes and prices are in the shop.</p>
      </div>
    </section>
  );
}