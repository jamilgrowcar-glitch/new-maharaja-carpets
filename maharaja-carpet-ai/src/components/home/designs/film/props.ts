/* The things that stand in the 3D rooms. Each one stands on the floor at 0,0,0 and looks towards +z. */
import type { Builder, V3 } from "./builder";

type B = Builder;

export function legs(b: B, w: number, d: number, h: number, color = "#5a3d28", r = 0.022) {
  b.use({ color, mat: "wood" }, () => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.post((x * w) / 2, 0, (z * d) / 2, r * 0.7, h, r); });
}

export function sofa(b: B, { w = 2.1, color = "#1d6b70", seats = 3, pillows = [] as string[], leg = "#5a3d28", mat = "fabric" as "fabric" | "gloss" } = {}) {
  legs(b, w - 0.24, 0.66, 0.15, leg);
  b.use({ color, mat }, () => {
    b.box(0, 0.14, 0, w - 0.06, 0.2, 0.86, 0.04);
    const inner = w - 0.4, one = inner / seats;
    for (let i = 0; i < seats; i++) {
      const x = -inner / 2 + one * (i + 0.5);
      b.box(x, 0.32, 0.06, one - 0.012, 0.17, 0.74, 0.055);
      b.at(x, 0.46, -0.25, [-9, 0, 0], () => b.box(0, 0, 0, one - 0.02, 0.44, 0.2, 0.08));
    }
    b.box(0, 0.16, -0.38, w - 0.1, 0.62, 0.14, 0.06);
    for (const s of [-1, 1]) b.box(s * (w / 2 - 0.1), 0.14, 0.01, 0.2, 0.5, 0.88, 0.075);
  });
  pillows.forEach((c, i) => b.use({ color: c, mat: "fabric" }, () => b.at((i % 2 ? 1 : -1) * (w / 2 - 0.42 - Math.floor(i / 2) * 0.3), 0.5, 0.02 + (i % 2) * 0.03, [-20, (i % 2 ? -1 : 1) * 16, 4], () => b.box(0, 0, 0, 0.42, 0.42, 0.15, 0.074))));
}

export function table(b: B, { w = 1.8, d = 0.9, h = 0.75, top = "#a87443", leg = "#6a4528" } = {}) {
  b.use({ color: top, mat: "wood" }, () => b.box(0, h - 0.045, 0, w, 0.045, d, 0.012));
  b.use({ color: leg, mat: "wood" }, () => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * (w / 2 - 0.09), 0, z * (d / 2 - 0.09), 0.06, h - 0.045, 0.06); b.box(0, h - 0.13, 0, w - 0.2, 0.08, d - 0.2); });
}

export function chair(b: B, { color = "#c9d6cf", frame = "#6a4528" } = {}) {
  b.use({ color: frame, mat: "wood" }, () => {
    for (const x of [-1, 1]) { b.box(x * 0.19, 0, 0.18, 0.035, 0.43, 0.035); b.at(x * 0.19, 0, -0.2, [-5, 0, 0], () => b.box(0, 0, 0, 0.035, 0.9, 0.035)); }
    b.at(0, 0.66, -0.262, [-5, 0, 0], () => b.box(0, 0, 0, 0.36, 0.2, 0.025, 0.01));
  });
  b.use({ color, mat: "fabric" }, () => b.box(0, 0.42, 0, 0.43, 0.06, 0.43, 0.025));
}

export function officeChair(b: B, color = "#22303a", metal = "#c7ccd0") {
  b.use({ color: metal, mat: "gloss" }, () => {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3; b.pipe([[0, 0.1, 0], [x * 0.6, 0.085, z * 0.6], [x, 0.07, z]], 0.018, 6); b.use({ color: "#23272b" }, () => b.ball(x, 0.032, z, 0.032, 1, 10)); }
    b.post(0, 0.08, 0, 0.026, 0.34);
    for (const s of [-1, 1]) b.pipe([[s * 0.2, 0.42, -0.02], [s * 0.29, 0.44, -0.02], [s * 0.3, 0.64, -0.02]], 0.014, 6);
    b.pipe([[0, 0.41, -0.16], [0, 0.46, -0.27], [0, 0.72, -0.29]], 0.022, 8);
  });
  b.use({ color, mat: "fabric" }, () => {
    b.box(0, 0.42, 0.02, 0.5, 0.085, 0.48, 0.04); b.at(0, 0.56, -0.25, [-7, 0, 0], () => b.box(0, 0, 0, 0.46, 0.58, 0.06, 0.03));
    for (const s of [-1, 1]) b.box(s * 0.3, 0.635, 0, 0.07, 0.03, 0.26, 0.014);
  });
}

export function desk(b: B, { w = 1.5, top = "#d8b98c", leg = "#e6eaec", screen = "#16232b" } = {}) {
  b.use({ color: top, mat: "wood" }, () => b.box(0, 0.7, 0, w, 0.035, 0.7, 0.008));
  b.use({ color: leg, mat: "gloss" }, () => { for (const x of [-1, 1]) { b.box(x * (w / 2 - 0.08), 0, 0, 0.05, 0.7, 0.05); b.box(x * (w / 2 - 0.08), 0, 0, 0.06, 0.03, 0.62); } b.box(0, 0.64, 0, w - 0.2, 0.05, 0.04); });
  b.use({ color: "#aeb6bb", mat: "gloss" }, () => { b.post(0, 0.735, -0.18, 0.1, 0.012); b.box(0, 0.74, -0.2, 0.04, 0.2, 0.02); });
  b.use({ color: screen, mat: "gloss" }, () => b.box(0, 0.86, -0.18, 0.58, 0.35, 0.025, 0.008));
  b.use({ color: "#f3f5f5" }, () => { b.box(0, 0.736, 0.12, 0.42, 0.014, 0.14, 0.005); b.box(0.32, 0.736, 0.13, 0.06, 0.022, 0.1, 0.01); });
}

export function bed(b: B, { w = 1.7, head = "#8a6a86", cover = "#efe6ee", throwOver = "#d9a441", pillow = "#ffffff" } = {}) {
  legs(b, w - 0.2, 1.9, 0.14);
  b.use({ color: head, mat: "fabric" }, () => { b.box(0, 0.12, 0, w + 0.06, 0.2, 2.08, 0.04); const n = 7; for (let i = 0; i < n; i++) b.box(-(w + 0.12) / 2 + ((w + 0.12) / n) * (i + 0.5), 0.15, -1.06, (w + 0.12) / n - 0.004, 1.0, 0.13, 0.05); });
  b.use({ color: "#f7f4f0", mat: "fabric" }, () => b.box(0, 0.3, 0, w, 0.22, 2.0, 0.07));
  b.use({ color: cover, mat: "fabric" }, () => b.box(0, 0.34, 0.24, w + 0.08, 0.24, 1.56, 0.09));
  b.use({ color: throwOver, mat: "fabric" }, () => b.box(0, 0.345, 0.66, w + 0.11, 0.25, 0.46, 0.09));
  b.use({ color: pillow, mat: "fabric" }, () => { for (const s of [-1, 1]) b.at(s * w * 0.24, 0.53, -0.74, [-28, 0, 0], () => b.box(0, 0, 0, 0.66, 0.17, 0.42, 0.08)); });
}

export function floorLamp(b: B, { shade = "#fff3dd", metal = "#b48a4a", h = 1.55, zone }: { shade?: string; metal?: string; h?: number; zone?: number } = {}) {
  b.use({ color: metal, mat: "gloss" }, () => { b.post(0, 0, 0, 0.14, 0.025); b.post(0, 0, 0, 0.012, h); });
  b.use({ color: shade, mat: "lamp", ...(zone !== undefined && { zone }) }, () => b.lathe(0, 0, [[0.19, h - 0.06], [0.14, h + 0.2]]));
}
export function pendant(b: B, { y = 1.9, top = 2.6, r = 0.24, color = "#d8a24a", mat = "gloss" as "gloss" | "lamp" } = {}) {
  b.use({ color: "#2a2a2a" }, () => b.post(0, y + r * 0.7, 0, 0.006, top - y - r * 0.7, 0.006, 6));
  b.use({ color, mat }, () => b.lathe(0, 0, [[r, y], [r * 0.92, y + r * 0.35], [r * 0.5, y + r * 0.66], [0, y + r * 0.74]], 24));
  b.use({ color: "#ffe9bd", mat: "lamp" }, () => b.ball(0, y + r * 0.2, 0, r * 0.28));
}

export function plant(b: B, { h = 1.1, pot = "#e9ece8", leaf = "#3f7a4a", n = 18, wide = 0.11 } = {}) {
  b.use({ color: pot, mat: "gloss" }, () => b.lathe(0, 0, [[0, 0], [0.12, 0], [0.12, 0], [0.17, 0.3], [0.17, 0.3], [0.15, 0.3], [0.15, 0.27], [0, 0.27]], 22));
  b.use({ color: leaf, mat: "leaf" }, () => {
    for (let i = 0; i < n; i++) {
      const a = i * 137.5 + b.rnd() * 20, l = h * (0.55 + 0.45 * b.rnd()), lean = 0.18 + 0.62 * (i / n), wd = wide * (0.8 + b.rnd() * 0.5);
      b.at(0, 0.27, 0, a, () => b.sheet(7, 2, (u, v) => { const s = Math.sin(Math.PI * Math.pow(u, 0.75)) * wd, x = Math.sin(u * lean * 2.1) * l * 0.62; return [x + Math.abs(v - 0.5) * s * 0.5, Math.cos(u * lean * 1.6) * l * u, (v - 0.5) * 2 * s * 0.6]; }));
    }
  });
}

export function shelf(b: B, { w = 1.0, h = 1.9, color = "#9c6b40", books = ["#c8553d", "#1d6b70", "#e7c36a", "#f1ece2", "#33475b"] } = {}) {
  b.use({ color, mat: "wood" }, () => { for (const s of [-1, 1]) b.box(s * (w / 2 - 0.015), 0, 0, 0.03, h, 0.3); for (let i = 0; i < 6; i++) b.box(0, (i * (h - 0.03)) / 5, 0, w - 0.06, 0.03, 0.3); b.box(0, 0, -0.142, w - 0.06, h, 0.012); });
  for (let r = 0; r < 5; r++) { let x = -w / 2 + 0.06; const y = (r * (h - 0.03)) / 5 + 0.03; while (x < w / 2 - 0.1) { const t = 0.025 + b.rnd() * 0.035; if (b.rnd() > 0.82) { x += 0.12; continue; } const bh = 0.2 + b.rnd() * 0.1; b.use({ color: books[Math.floor(b.rnd() * books.length)], mat: "fabric" }, () => b.box(x + t / 2, y, 0.02, t - 0.003, bh, 0.2)); x += t; } }
}

/** Curtain hanging from height h, w wide, in folds. */
export function curtain(b: B, { w = 0.9, h = 2.4, folds = 7, color = "#e7e3da", deep = 0.055 } = {}) {
  b.use({ color, mat: "fabric" }, () => b.sheet(folds * 8, 6, (u, v) => { const y = h * v, k = 1 - 0.25 * v; return [(u - 0.5) * w + Math.sin(u * folds * 4.1 + v) * 0.01, y, Math.sin(u * folds * Math.PI * 2) * deep * k + Math.sin(u * 5 + v * 2.2) * 0.015]; }, (u, v) => [u * w * 1.5, v * h]));
}
export function rod(b: B, w: number, y: number, color = "#b48a4a") { b.use({ color, mat: "gloss" }, () => { b.pipe([[-w / 2, y, 0], [w / 2, y, 0]], 0.014); for (const s of [-1, 1]) b.ball((s * w) / 2, y, 0, 0.03, 1, 12); }); }

/** Venetian blind: many thin slats, w wide, from the top h down to `to`. */
export function slats(b: B, { w = 1.2, h = 2.2, to = 0.9, color = "#f4efe4", tilt = 32, gap = 0.048 } = {}) {
  b.use({ color }, () => { b.box(0, h, 0, w + 0.02, 0.045, 0.06); for (let y = h - gap; y > to; y -= gap) b.at(0, y, 0, [tilt, 0, 0], () => b.box(0, 0, 0, w, 0.004, 0.048)); b.box(0, to - 0.03, 0, w, 0.02, 0.04); for (const s of [-1, 1]) b.box(s * w * 0.36, to, 0, 0.006, h - to, 0.003); });
}
export function rollerBlind(b: B, { w = 1.2, h = 2.2, to = 1.1, color = "#e9b7a2" } = {}) {
  b.use({ color, mat: "fabric" }, () => b.box(0, to, 0.01, w, h - to, 0.006));
  b.use({ color: "#dfe3e4", mat: "gloss" }, () => { b.box(0, to - 0.02, 0.012, w, 0.026, 0.018, 0.006); b.at(0, h + 0.02, 0, [0, 0, 90], () => b.post(0, -w / 2, 0, 0.035, w)); });
}

/** Window in a wall that looks towards +z. Its sill is at height y. */
export function windowFrame(b: B, { w = 1.4, h = 1.5, y = 0.8, frame = "#f7f7f4", glass = "#b9dcea", bars = 1 } = {}) {
  b.use({ color: glass, mat: "glass" }, () => b.quad([-w / 2, y, 0.012], [w / 2, y, 0.012], [w / 2, y + h, 0.012], [-w / 2, y + h, 0.012]));
  b.use({ color: frame }, () => {
    const t = 0.06; for (const s of [-1, 1]) b.box((s * (w + t)) / 2, y - t, 0.03, t, h + t * 2, 0.07); b.box(0, y - t, 0.03, w, t, 0.07); b.box(0, y + h, 0.03, w, t, 0.07);
    for (let i = 1; i <= bars; i++) b.box(-w / 2 + (w * i) / (bars + 1), y, 0.025, 0.04, h, 0.04); b.box(0, y + h * 0.64, 0.025, w, 0.035, 0.035); b.box(0, y - t - 0.03, 0.06, w + 0.2, 0.03, 0.16);
  });
}

/** Picture in a frame, hanging at height y. */
export function picture(b: B, cell: number, w: number, h: number, y: number, frame = "#2f2a26", border = 0.07) {
  b.use({ color: frame, mat: "wood" }, () => { const t = 0.03; b.box(0, y - t, 0.02, w + t * 2, t, 0.04); b.box(0, y + h, 0.02, w + t * 2, t, 0.04); for (const s of [-1, 1]) b.box((s * (w + t)) / 2, y, 0.02, t, h, 0.04); });
  b.use({ color: "#fbfaf6" }, () => b.quad([-w / 2, y, 0.012], [w / 2, y, 0.012], [w / 2, y + h, 0.012], [-w / 2, y + h, 0.012]));
  b.use({ mat: "photo", cell }, () => b.quad([-w / 2 + border, y + border, 0.016], [w / 2 - border, y + border, 0.016], [w / 2 - border, y + h - border, 0.016], [-w / 2 + border, y + h - border, 0.016], [0, 0, 1, 1]));
}

/** Carpet lying flat: l metres along x and w along z, with the woven pattern of picture 0 (its long side lies along x). */
export function rug(b: B, l: number, w: number, { cell = 0, color = "#c9b89a", steps = 40 } = {}) {
  b.use({ mat: "rug", cell }, () => b.sheet(steps, 2, (u, v) => [(u - 0.5) * l, 0.014, (0.5 - v) * w], (u, v) => [v, u]));
  b.use({ color, mat: "fabric" }, () => { for (const s of [-1, 1]) b.sheet(steps, 1, (u, v) => [(u - 0.5) * l, 0.014 * v, (s * w) / 2], (u, v) => [u, v]); });
}
export function rolledRug(b: B, len: number, r = 0.15, cell = 0) {
  b.use({ mat: "rug", cell }, () => b.roll(0, 0, 0, r, len, 0.035, 5));
}
export function grassRoll(b: B, len: number, r = 0.17) { b.use({ color: "#3f7a34", mat: "grass" }, () => b.roll(0, 0, 0, r, len, 0.04, 4)); }

export function bucket(b: B, color = "#e2a93b", water = "#bfe3ea") {
  b.use({ color, mat: "gloss" }, () => { b.lathe(0, 0, [[0, 0], [0.11, 0], [0.11, 0], [0.15, 0.27], [0.15, 0.27], [0.162, 0.275], [0.162, 0.29], [0.142, 0.29], [0.135, 0.2]], 24); });
  b.use({ color: water, mat: "glass" }, () => b.post(0, 0.21, 0, 0.137, 0.004));
  b.use({ color: "#9aa4a8", mat: "gloss" }, () => b.pipe(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 0.16, 0.27 + Math.sin(a) * 0.05, Math.sin(a) * 0.15]; }), 0.006, 6));
}
export function spray(b: B, color = "#3aa6b9") {
  b.use({ color, mat: "gloss" }, () => b.lathe(0, 0, [[0, 0], [0.045, 0], [0.045, 0], [0.046, 0.13], [0.02, 0.18], [0.02, 0.2], [0, 0.2]], 18));
  b.use({ color: "#ffffff", mat: "gloss" }, () => { b.box(0.012, 0.2, 0, 0.075, 0.04, 0.03, 0.008); b.at(0.03, 0.15, 0, [0, 0, 18], () => b.box(0, 0, 0, 0.012, 0.055, 0.016)); });
}
export function mop(b: B, color = "#f2f6f6") {
  b.use({ color: "#c9d2d4", mat: "gloss" }, () => b.pipe([[0, 0.05, 0], [0, 1.35, -0.28]], 0.013));
  b.use({ color, mat: "fabric" }, () => b.box(0, 0, 0.02, 0.42, 0.045, 0.13, 0.02));
}
export function vacuum(b: B, color = "#d4553a") {
  b.use({ color, mat: "gloss" }, () => { b.box(0, 0.06, 0, 0.3, 0.24, 0.4, 0.11); });
  b.use({ color: "#2b3338" }, () => { for (const s of [-1, 1]) b.at(s * 0.15, 0.1, -0.08, [0, 0, 90], () => b.post(0, -0.02, 0, 0.1, 0.04)); b.pipe(Array.from({ length: 15 }, (_, i): V3 => { const a = i / 14; return [0.5 * a, 0.27 + 1.45 * a * (1 - a) + 0.42 * a, 0.12 + 0.36 * a]; }), 0.02, 8); b.pipe([[0.49, 0.74, 0.46], [0.58, 0.05, 0.98]], 0.014); b.box(0.58, 0.0, 1.0, 0.3, 0.045, 0.1, 0.02); });
}
export function toolbox(b: B, color = "#c8452f") {
  b.use({ color, mat: "gloss" }, () => { b.box(0, 0, 0, 0.44, 0.17, 0.22, 0.015); b.box(0, 0.172, 0, 0.45, 0.06, 0.23, 0.02); });
  b.use({ color: "#23282c", mat: "gloss" }, () => { b.pipe([[-0.12, 0.23, 0], [-0.12, 0.29, 0], [0.12, 0.29, 0], [0.12, 0.23, 0]], 0.012, 6); for (const s of [-1, 1]) b.box(s * 0.13, 0.15, 0.115, 0.04, 0.05, 0.012); });
}
export function hammer(b: B) {
  b.use({ color: "#a87443", mat: "wood" }, () => b.box(0, 0, 0, 0.3, 0.024, 0.03, 0.01)); b.use({ color: "#8d969b", mat: "gloss" }, () => b.box(0.15, -0.012, 0, 0.04, 0.048, 0.12, 0.008));
}

/** Flutes of a wooden wall panel, w wide and h high, against a wall that looks towards +z. */
export function flutes(b: B, w: number, h: number, color = "#a5713f", gap = 0.075) {
  b.use({ color: "#3b2a1e" }, () => b.box(0, 0, 0.008, w, h, 0.012));
  b.use({ color, mat: "wood" }, () => { const n = Math.floor(w / gap); for (let i = 0; i < n; i++) b.box(-w / 2 + gap * (i + 0.5), 0, 0.03, gap * 0.56, h, 0.04); });
}
/** Glass partition with film stripes. */
export function glassWall(b: B, w: number, h: number, film = "#e6f1f3") {
  b.use({ color: "#22303a" }, () => { for (const s of [-1, 0, 1]) b.box((s * w) / 2, 0, 0, 0.04, h, 0.05); b.box(0, 0, 0, w, 0.05, 0.05); b.box(0, h - 0.04, 0, w, 0.04, 0.05); });
  b.use({ color: film }, () => { for (let i = 0; i < 9; i++) b.box(0, 0.75 + i * 0.085, 0, w, 0.05 - i * 0.004, 0.006); });
}
