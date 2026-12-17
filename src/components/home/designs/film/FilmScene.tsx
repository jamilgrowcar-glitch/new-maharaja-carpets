"use client";

import { useEffect, useRef } from "react";

/** The same condition as in films.css: only then the page has room for the film. */
const PLAYS = "(prefers-reduced-motion: no-preference) and (scripting: enabled) and (min-height: 500px)";

/** Loads the 3D drawing after the page is ready. Anything that goes wrong leaves the still picture and the plain list of chapters. */
export function FilmScene({ scene }: { scene: "cinema" | "build" | "house" | "doors" | "ring" }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = place.current!, film = host.closest<HTMLElement>(".film")!, plays = matchMedia(PLAYS);
    let stop: (() => void) | undefined, turn = 0;
    const play = async () => {
      stop?.(); stop = undefined;
      const mine = ++turn;
      if (!plays.matches) return;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      host.replaceChildren(canvas);
      try {
        const [{ run }, painter] = await Promise.all([
          import("./run"),
          scene === "cinema" ? import("./carpet").then((m) => m.carpetPainter(canvas, film.querySelector<HTMLElement>(".film-room")!)) : import("./painters").then((m) => m.scenePainter(canvas, scene)),
        ]);
        if (mine !== turn) return painter.stop();
        stop = run(film, canvas, painter);
      } catch {
        if (mine === turn) film.dataset.still = "";
      }
    };
    play();
    plays.addEventListener("change", play);
    return () => { turn++; plays.removeEventListener("change", play); stop?.(); };
  }, [scene]);
  return <div ref={place} className="film-canvas" />;
}