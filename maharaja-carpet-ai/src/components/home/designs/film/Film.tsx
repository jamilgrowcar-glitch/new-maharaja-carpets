import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Photo } from "../shared";
import type { Chapter } from "./chapters";
import { FilmScene } from "./FilmScene";

const to = ({ href, label }: { href: string; label: string }, className?: string) =>
  href.startsWith("#") ? <a key={href + label} href={href} className={className}>{label}</a> : <Link key={href + label} href={href} className={className}>{label}</Link>;

/**
 * A 3D scene that plays while the visitor scrolls, with one chapter of text and links for every part of the business.
 * All words and links are normal page content. Without 3D, or when the visitor prefers no motion, they stand below a still picture (films.css).
 */
export function Film({ scene, list, label, cue, hint, again }: { scene: "cinema" | "build" | "house" | "doors" | "ring"; list: Chapter[]; label: string; cue: string; hint?: string; again?: string }) {
  return (
    <section className={`film film-${scene}`} aria-label={label}>
      <div className="film-stage">
        <picture className="film-still">
          <source media="(orientation: portrait)" srcSet={`/design-scenes/${scene}-phone.webp`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/design-scenes/${scene}.webp`} alt="" width={1440} height={810} fetchPriority="high" />
        </picture>
        <FilmScene scene={scene} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {scene === "cinema" && <img className="film-room" src="/design-scenes/room.webp" srcSet="/design-scenes/room-small.webp 1200w, /design-scenes/room.webp 2400w" sizes="(orientation: portrait) 178vh, 100vw" alt="" width={2400} height={1350} loading="lazy" />}
        <div className="film-bar">
          {hint && <p className="film-hint">{hint}</p>}
          <button type="button" data-step="-1" aria-label="Previous part"><ArrowLeft aria-hidden="true" /></button>
          <nav className="film-rail" aria-label="Parts of this film">
            {list.map((c) => <a key={c.id} href={`#film-${c.id}`} data-go={c.t}>{c.short}</a>)}
          </nav>
          <button type="button" data-step="1" aria-label="Next part"><ArrowRight aria-hidden="true" /></button>
        </div>
      </div>
      <div className="film-parts">
        {list.map((c, i) => {
          const Title = i === 0 ? "h1" : "h2";
          return (
            <div key={c.id} id={`film-${c.id}`} data-t={c.t} className="film-part">
              <div className="film-card">
                <Photo name={c.photo} decorative sizes="(min-width: 900px) 33vw, 100vw" className="film-photo" />
                <div className="film-words">
                  <Title>{c.title.split("\n").map((l, n) => <span key={n}>{l} </span>)}</Title>
                  {c.text && <p>{c.text}</p>}
                  {c.links.length > 0 && <ul>{c.links.map((l) => <li key={l.href + l.label}>{to(l)}</li>)}</ul>}
                  <div className="film-actions">
                    {c.actions.map((a, n) => to(a, `btn ${n ? "btn-outline" : "btn-gold"}`))}
                    {again && i === list.length - 1 && <button type="button" data-again className="btn btn-outline">{again}</button>}
                  </div>
                  {i === 0 && <p className="film-cue" aria-hidden="true"><i />{cue}</p>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}