/*
 * Ties the scroll position of a 3D homepage to its scene: which chapter is on the screen, how visible its text is,
 * dragging to look around, and a drawing quality that follows the speed of the visitor's computer or phone.
 */
export type Shot = { t: number; camT: number; yaw: number; w: number; h: number; tall: boolean; scale: number };
export type Painter = {
  draw: (s: Shot) => void;
  stop: () => void;
  /** How far dragging may turn the view, in radians. */
  turn: number;
  /** Parts of the film that need their own drawing quality. */
  part?: (t: number) => string;
  /** The chapter that belongs to a clicked place. */
  pick?: (x: number, y: number, s: Shot) => number | undefined;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Slow frames lower the number of points that are drawn. */
export class Quality {
  readonly best = Math.min(window.devicePixelRatio || 1, 1.5);
  scale = this.best;
  private slow = 0;
  private seen = 0;
  frame(ms: number) {
    if (ms > 250) return;
    this.seen++;
    if (ms > 30) this.slow++;
    if (this.seen < 24) return;
    if (this.slow > 12 && this.scale > 0.65) this.scale = Math.max(0.6, this.scale * 0.8);
    this.seen = this.slow = 0;
  }
}

export function run(film: HTMLElement, canvas: HTMLCanvasElement, painter: Painter) {
  const stage = film.querySelector<HTMLElement>(".film-stage")!, parts = [...film.querySelectorAll<HTMLElement>("[data-t]")], cards = parts.map((p) => p.querySelector<HTMLElement>(".film-card")!);
  const marks = [...film.querySelectorAll<HTMLAnchorElement>("[data-go]")], rail = film.querySelector<HTMLElement>(".film-rail"), bar = film.querySelector<HTMLElement>(".film-bar"), off = new AbortController(), on = { signal: off.signal };
  const upright = matchMedia("(orientation: portrait)"), qualities = new Map<string, Quality>();
  let stops: { t: number; y: number; h: number }[] = [], w = 1, h = 1, target = 0, shown = 0, yaw = 0, yawTo = 0, id = 0, last = 0, seen = true, again = 0, current = -1, rest = 0, shot: Shot | undefined;

  const measure = () => {
    w = stage.clientWidth; h = stage.clientHeight;
    const top = film.getBoundingClientRect().top;
    stops = parts.map((p, i) => { const b = p.getBoundingClientRect(); return { t: Number(p.dataset.t), y: i === 0 ? 0 : b.top - top + (b.height - h) / 2, h: b.height }; });
  };
  const where = () => parseFloat(getComputedStyle(stage).top || "0") - film.getBoundingClientRect().top;
  const chapterAt = (y: number) => {
    let i = 0;
    while (i < stops.length - 2 && y > stops[i + 1].y) i++;
    const a = stops[i], b = stops[i + 1], x = clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1);
    return a.t + (b.t - a.t) * clamp((x - 0.1) / 0.8, 0, 1);
  };
  const follow = () => {
    const y = where();
    // At the top of the page the message bar pushes the stage down: keep the chapter bar on the screen.
    if (bar) bar.style.transform = `translateY(${-clamp(Math.round(-y), 0, h / 3)}px)`;
    target = chapterAt(y);
    let best = 0;
    stops.forEach((s, i) => {
      const d = Math.abs(clamp(y, 0, stops[stops.length - 1].y) - s.y) / s.h, o = String(Math.round((1 - ease(0.22, 0.48, d)) * 50) / 50);
      if (cards[i].style.opacity !== o) { cards[i].style.opacity = o; cards[i].style.setProperty("--k", String(Math.round((1 - ease(0.1, 0.45, d)) * 50) / 50)); }
      if (d < Math.abs(y - stops[best].y) / stops[best].h) best = i;
    });
    if (best !== current) {
      current = best;
      marks.forEach((m) => {
        if (Number(m.dataset.go) !== stops[best].t) return m.removeAttribute("aria-current");
        m.setAttribute("aria-current", "true");
        if (rail) rail.scrollTo({ left: m.offsetLeft - (rail.clientWidth - m.offsetWidth) / 2, behavior: "smooth" });
      });
    }
    wake();
  };
  const tick = (now: number) => {
    id = 0;
    const dt = last ? now - last : 16.7, part = painter.part?.(shown) ?? "", k = Math.min(dt, 100) / 16.667;
    last = now;
    let q = qualities.get(part);
    if (!q) qualities.set(part, (q = new Quality()));
    q.frame(dt);
    shown += (target - shown) * (1 - Math.pow(0.88, k)); if (Math.abs(target - shown) < 0.0006) shown = target;
    yaw += (yawTo - yaw) * (1 - Math.pow(0.84, k)); if (Math.abs(yawTo - yaw) < 0.0006) yaw = yawTo;
    const played = again ? clamp((now - again) / 7500, 0, 1) : 1; if (played === 1) again = 0;
    const end = stops[stops.length - 1].t;
    shot = { t: again ? played * end : shown, camT: shown, yaw, w, h, tall: upright.matches, scale: q.scale };
    painter.draw(shot);
    if ((shown !== target || yaw !== yawTo || again) && seen) { id = requestAnimationFrame(tick); return; }
    last = 0;
    // Standing still: one more picture in full sharpness.
    if (seen && q.scale < q.best) { const still = { ...shot, scale: q.best }; clearTimeout(rest); rest = window.setTimeout(() => painter.draw(still), 280); }
  };
  function wake() { clearTimeout(rest); if (!id && seen) id = requestAnimationFrame(tick); }

  addEventListener("scroll", () => { if (Math.abs(target - chapterAt(where())) > 0.02) { yawTo = 0; if (again) again = 0; } follow(); }, { passive: true, ...on });
  const size = new ResizeObserver(() => { measure(); follow(); }); size.observe(stage); size.observe(film);
  const sight = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) follow(); }); sight.observe(stage);

  let from: { x: number; yaw: number; moved: boolean } | undefined;
  stage.addEventListener("pointerdown", (e) => { if (e.button === 0 && !(e.target as Element).closest("a, button")) { from = { x: e.clientX, yaw: yawTo, moved: false }; stage.setPointerCapture(e.pointerId); } }, on);
  stage.addEventListener("pointermove", (e) => {
    if (!from) return;
    if (Math.abs(e.clientX - from.x) > 6) from.moved = true;
    if (from.moved) { yawTo = clamp(from.yaw + ((e.clientX - from.x) / w) * 2.4, -painter.turn, painter.turn); wake(); }
  }, on);
  stage.addEventListener("pointerup", (e) => {
    const f = from; from = undefined;
    if (!f || f.moved || !shot || !painter.pick) return;
    const b = canvas.getBoundingClientRect(), go = painter.pick(e.clientX - b.left, e.clientY - b.top, shot);
    if (go !== undefined) marks.find((m) => Number(m.dataset.go) === go)?.click();
  }, on);
  stage.addEventListener("pointercancel", () => { from = undefined; }, on);
  film.querySelectorAll<HTMLElement>("[data-step]").forEach((b) => b.addEventListener("click", () => marks[clamp(current + Number(b.dataset.step), 0, marks.length - 1)].click(), on));
  film.querySelector("[data-again]")?.addEventListener("click", () => { again = performance.now(); wake(); }, on);

  const clean = () => { off.abort(); size.disconnect(); sight.disconnect(); cancelAnimationFrame(id); clearTimeout(rest); cards.forEach((c) => c.removeAttribute("style")); bar?.removeAttribute("style"); painter.stop(); };
  canvas.addEventListener("webglcontextlost", () => { delete film.dataset.live; clean(); }, on);
  measure(); follow(); shown = target; film.dataset.live = "";
  return clean;
}