/*
 * The four 3D homepages. Time `t` counts the chapters of the page:
 * 0 start, 1 flooring, 2 curtains and blinds, 3 carpets, 4 artificial grass, 5 interiors, 6 furniture, 7 repair, 8 cleaning, 9 end.
 * The picture numbers (`cell`) are the places in public/design-scenes/atlas.webp.
 */
import type { Builder, V3 } from "./builder";
import type { SceneDef } from "./engine";
import * as P from "./props";

const ramp = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const screen = (hex: string): V3 => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const CARPET = 0, LEAVES = 5, ABSTRACT = 11;

/* ───────────── 1. A room that builds itself ───────────── */
function buildRoom(b: Builder) {
  const X = 2.6, Z = 2.2, H = 2.75;
  b.use({ color: "#e9f0f0", mat: "ground" }, () => b.quad([-40, -0.3, 40], [40, -0.3, 40], [40, -0.3, -40], [-40, -0.3, -40]));
  b.use({ color: "#b9b7b1", mat: "concrete" }, () => { b.box(-0.06, -0.3, -0.06, X * 2 + 0.12, 0.3, Z * 2 + 0.12); b.box(X + 0.86, -0.3, 0, 1.64, 0.24, Z * 2); });
  b.use({ color: "#f4f3ee", mat: "plain" }, () => { b.box(-0.06, 0, -Z - 0.07, X * 2 + 0.12, H, 0.14); b.box(-X - 0.07, 0, 0, 0.14, H, Z * 2); });
  b.use({ color: "#0f5a60" }, () => { b.box(-0.06, H, -Z - 0.07, X * 2 + 0.14, 0.035, 0.16); b.box(-X - 0.07, H, 0.035, 0.16, 0.035, Z * 2 + 0.07); });
  // 1: floor boards, one after the other
  const rows = 12, wide = (Z * 2) / rows, tones = ["#c99b66", "#bf8d58", "#d3a874", "#c69560", "#b98650"];
  for (let r = 0; r < rows; r++) {
    let x = -X; const cuts = r % 3 === 0 ? [1.9, 1.9, 1.4] : r % 3 === 1 ? [1.2, 2.2, 1.8] : [2.3, 1.7, 1.2];
    cuts.forEach((l, i) => { b.move({ kind: "from", t: 0.26 + r * 0.026 + i * 0.03, dur: 0.34, v: [0.0, 0.72 + r * 0.035 + i * 0.09, 0] }, () => b.use({ color: tones[(r * 3 + i) % 5], mat: "wood" }, () => b.box(x + l / 2, 0, -Z + wide * (r + 0.5), l - 0.006, 0.024, wide - 0.006))); x += l; });
  }
  // 2: windows with a blind and with curtains
  b.at(-1.32, 0, -Z, 0, () => { P.windowFrame(b, { w: 1.45, h: 1.55, y: 0.75, glass: "#a9d8e6" }); b.move({ kind: "drop", t: 1.3, dur: 0.55, v: [0, 2.38, 0], d: 0.06 }, () => b.at(0, 0, 0.11, 0, () => P.slats(b, { w: 1.5, h: 2.36, to: 1.15, color: "#f2c3ad" }))); });
  b.at(0.72, 0, -Z, 0, () => {
    P.windowFrame(b, { w: 1.3, h: 1.75, y: 0.55, glass: "#a9d8e6" });
    b.move({ kind: "from", t: 1.2, dur: 0.3, v: [0, 1.5, 0] }, () => b.at(0, 0, 0.15, 0, () => P.rod(b, 2.15, 2.52)));
    for (const s of [-1, 1]) b.move({ kind: "drawX", t: 1.45, dur: 0.5, v: [s * 1.0, 0, 0], d: 0.05 }, () => b.at(s * 0.76, 0.03, 0.15, 0, () => P.curtain(b, { w: 0.52, h: 2.48, folds: 5, color: "#ffffff" })));
  });
  // 3: the carpet floats down
  b.move({ kind: "from", t: 2.25, dur: 0.6, v: [0.25, 1.72, 0.1] }, () => b.at(-0.45, 0.024, 0.25, 0, () => P.rug(b, 2.75, 1.85, { cell: CARPET })));
  // 4: grass on the terrace
  const gx = X + 0.08;
  b.use({ color: "#3c7d35", mat: "grass" }, () => b.move({ kind: "lay", t: 3.22, dur: 0.6, v: [gx, 0, 0], d: 1.56 }, () => b.sheet(40, 1, (u, v) => [gx + u * 1.56, -0.035, Z - v * Z * 2], (u, v) => [u * 1.6, v * 4.4])));
  b.move({ kind: "roll", t: 3.22, dur: 0.6, v: [gx, -0.05, 0], d: 1.56 }, () => b.use({ color: "#3c7d35", mat: "grass" }, () => b.roll(gx, -0.05, 0, 0.17, Z * 2, 0.03, 4)));
  b.move({ kind: "from", t: 3.45, dur: 0.45, v: [0, 3.0, 0] }, () => { b.at(3.75, -0.04, -1.72, 0, () => P.plant(b, { h: 1.25, pot: "#f28f79", n: 20 })); b.at(3.42, -0.035, 0.15, -90, () => { P.table(b, { w: 0.5, d: 0.5, h: 0.42, top: "#f4f3ee", leg: "#0f5a60" }); }); b.at(3.42, -0.035, 0.95, 180, () => P.chair(b, { color: "#f28f79", frame: "#0f5a60" })); });
  // 5: wall panels, wallpaper, pictures, lamp
  b.at(-X, 0, 0, 90, () => {
    b.move({ kind: "from", t: 4.22, dur: 0.5, v: [0, 2.2, 0] }, () => b.at(-0.2, 0.03, 0, 0, () => P.flutes(b, 2.5, H - 0.05, "#b07a45")));
    b.move({ kind: "drop", t: 4.35, dur: 0.5, v: [0, H - 0.02, 0], d: 0.004 }, () => b.use({ color: "#1b7177", mat: "paper" }, () => { b.quad([-2.18, 0.02, 0.008], [-1.47, 0.02, 0.008], [-1.47, H - 0.02, 0.008], [-2.18, H - 0.02, 0.008]); b.quad([1.07, 0.02, 0.008], [2.18, 0.02, 0.008], [2.18, H - 0.02, 0.008], [1.07, H - 0.02, 0.008]); }));
  });
  b.move({ kind: "from", t: 4.45, dur: 0.45, v: [0, 2.6, 0] }, () => b.at(2.08, 0, -Z, 0, () => P.picture(b, ABSTRACT, 0.62, 0.82, 1.35, "#0f5a60", 0.05)));
  // 6: furniture
  b.move({ kind: "from", t: 5.18, dur: 0.5, v: [0.1, 2.75, 0] }, () => b.at(-1.98, 0.024, 0.2, 90, () => P.sofa(b, { w: 2.05, color: "#167179", seats: 2, pillows: ["#f28f79", "#f5e7d2", "#e9b94f"] })));
  b.move({ kind: "from", t: 5.28, dur: 0.5, v: [0.2, 2.35, 0.1] }, () => b.at(-0.55, 0.04, 0.3, 90, () => { P.table(b, { w: 0.95, d: 0.55, h: 0.36, top: "#8e5c34" }); b.use({ color: "#f5e7d2", mat: "gloss" }, () => b.lathe(0.15, 0, [[0.05, 0.36], [0.12, 0.43], [0.11, 0.43], [0.04, 0.37]])); }));
  b.move({ kind: "from", t: 5.35, dur: 0.5, v: [0.5, 2.95, -0.2] }, () => b.at(1.72, 0.024, -1.72, 0, () => { b.at(0, 0, 0, 180, () => P.desk(b, { w: 1.35, top: "#d9b184" })); }));
  b.move({ kind: "from", t: 5.42, dur: 0.5, v: [0.7, 2.5, 0.2] }, () => b.at(1.62, 0.024, -1.02, 168, () => P.officeChair(b, "#f28f79")));
  b.move({ kind: "from", t: 5.45, dur: 0.5, v: [0, 3.0, 0] }, () => { b.at(-2.3, 0.024, -1.72, 0, () => P.plant(b, { h: 1.35, n: 20, pot: "#f5e7d2" })); b.at(-2.2, 0.024, 1.75, 0, () => P.floorLamp(b, { h: 1.45 })); });
  // 7: an armchair is put together again
  const ax = 0.98, az = 1.28, c = "#e9b94f", part = (v: V3, t: number, fn: () => void) => b.move({ kind: "from", t: t - 0.2, dur: 0.48, v }, () => b.at(ax, 0.024, az, -38, fn));
  part([0, 1.15, 0], 6.35, () => P.legs(b, 0.66, 0.6, 0.16));
  part([0, 1.5, 0], 6.42, () => b.use({ color: c, mat: "fabric" }, () => b.box(0, 0.15, 0, 0.8, 0.18, 0.76, 0.05)));
  part([0.15, 2.1, 0], 6.55, () => b.use({ color: c, mat: "fabric" }, () => b.box(0, 0.32, 0.04, 0.56, 0.16, 0.66, 0.06)));
  part([0.3, 2.3, 0.4], 6.65, () => b.use({ color: c, mat: "fabric" }, () => b.at(0, 0.2, -0.32, [-8, 0, 0], () => b.box(0, 0, 0, 0.78, 0.72, 0.17, 0.08))));
  part([0.9, 1.7, 0.2], 6.7, () => b.use({ color: c, mat: "fabric" }, () => b.box(-0.36, 0.16, 0.02, 0.15, 0.44, 0.74, 0.07)));
  part([-0.9, 1.9, 0.2], 6.75, () => b.use({ color: c, mat: "fabric" }, () => b.box(0.36, 0.16, 0.02, 0.15, 0.44, 0.74, 0.07)));
  b.move({ kind: "from", t: 6.1, dur: 0.4, v: [0.4, 2.9, 0.3] }, () => { b.at(1.98, 0.024, 1.5, -20, () => P.toolbox(b, "#d4553a")); b.at(1.95, 0.036, 1.12, 30, () => P.hammer(b)); });
  // 8: cleaning
  b.move({ kind: "from", t: 7.1, dur: 0.45, v: [0.3, 3.3, 0.2] }, () => { b.at(2.2, 0.024, 0.15, 0, () => P.bucket(b, "#f28f79")); b.at(1.85, 0.024, 0.2, 30, () => P.spray(b)); b.at(2.32, 0.024, -0.35, [0, 12, 0], () => P.mop(b)); });
}
export const room: SceneDef = {
  build: buildRoom,
  region: { wide: [0.37, 0.04, 0.63, 0.92], tall: [0, 0.02, 1, 0.54] },
  keys: [
    { t: 0, pos: [7.4, 5.4, 9.6], tgt: [0.95, 1.5, 0], f: 1.28 }, { t: 1, pos: [5.4, 4.8, 7.4], tgt: [0.55, 0.45, 0.1], f: 1.2 }, { t: 2, pos: [2.6, 2.6, 5.6], tgt: [0.1, 1.25, -1.6], f: 1.2 },
    { t: 3, pos: [2.2, 3.3, 5.2], tgt: [-0.25, 0.35, 0.1], f: 1.3 }, { t: 4, pos: [7.2, 2.9, 4.4], tgt: [2.9, 0.4, -0.1], f: 1.3 }, { t: 5, pos: [5.2, 2.5, 3.6], tgt: [-1.3, 1.25, -0.5], f: 1.2 },
    { t: 6, pos: [5.0, 3.5, 5.8], tgt: [0.1, 0.75, -0.3], f: 1.25 }, { t: 7, pos: [3.6, 2.2, 5.2], tgt: [1.1, 0.6, 0.9], f: 1.4 }, { t: 8, pos: [5.6, 4.4, 7.2], tgt: [0.75, 0.7, 0], f: 1.25 }, { t: 9, pos: [6.4, 4.3, 8.0], tgt: [1.0, 0.9, 0], f: 1.3 },
  ],
  look: (t) => ({
    top: screen("#cfe3e6"), bottom: screen("#eef4f2"), sun: [0.62, 0.78, 0.5], sunCol: [1.9, 1.68, 1.4], sky: [0.5, 0.56, 0.62], ground: [0.36, 0.35, 0.33], fog: [6, 14], center: [0.5, 0.9, 0], radius: 6.4,
    expo: 0.82, lift: ramp(0.06, 0.45, t), sweep: -3 + 7.6 * ramp(7.35, 7.95, t), dust: ramp(7.05, 7.35, t) * (1 - ramp(7.93, 7.99, t)),
  }),
};

/* ───────────── 2. The open house at dusk ───────────── */
const W = 3.2, FH = 2.6, D = 1.65;
type Cell = { x: number; y: number; w: number; h: number };
export const HOUSE: Cell[] = [
  { x: 0, y: 0, w: W, h: FH }, /* 1 flooring */ { x: -3.36, y: 2.76, w: W, h: FH }, /* 2 bedroom: curtains and blinds */ { x: -3.36, y: 0, w: W, h: FH }, /* 3 living room: carpets */
  { x: 3.36, y: 5.52, w: W, h: 2.2 }, /* 4 roof garden */ { x: 0, y: 2.76, w: W, h: FH }, /* 5 interiors */ { x: 3.36, y: 0, w: W, h: FH }, /* 6 office and furniture */
  { x: 6.72, y: 0, w: W, h: FH }, /* 7 workshop */ { x: 3.36, y: 2.76, w: W, h: FH }, /* 8 cleaning */
];
function buildHouse(b: Builder) {
  const inRoom = (n: number, fn: () => void) => { const r = HOUSE[n - 1]; b.use({ zone: n }, () => b.at(r.x, r.y, 0, 0, fn)); };
  const shell = (n: number, wall: string, floor: string, mat: "wood" | "tile" | "fabric" | "concrete", paper = false) => inRoom(n, () => {
    const w = W / 2 - 0.006, d = D - 0.01, FH = 2.594;
    b.use({ color: floor, mat }, () => b.quad([-w, 0.006, d], [w, 0.006, d], [w, 0.006, -d], [-w, 0.006, -d]));
    b.use({ color: wall, mat: paper ? "paper" : "plain" }, () => b.quad([-w, 0, -d], [w, 0, -d], [w, FH, -d], [-w, FH, -d]));
    b.use({ color: wall }, () => { b.quad([-w, 0, d], [-w, 0, -d], [-w, FH, -d], [-w, FH, d]); b.quad([w, 0, -d], [w, 0, d], [w, FH, d], [w, FH, -d]); });
    b.use({ color: "#efe6dc" }, () => b.quad([-w, FH, -d], [w, FH, -d], [w, FH, d], [-w, FH, d]));
    b.use({ color: "#f6efe6" }, () => b.box(0, 0, -d + 0.01, W, 0.09, 0.02));
  });
  const out = "#e9dfe6", dark = "#8a4b63";
  // ground, slabs, outer walls, roof
  b.use({ color: "#4a3350", mat: "ground" }, () => b.quad([-60, -0.2, 60], [60, -0.2, 60], [60, -0.2, -60], [-60, -0.2, -60]));
  b.use({ color: out }, () => {
    b.box(0, -0.2, 0, 10.24, 0.2, D * 2 + 0.16); b.box(6.8, -0.2, 0, 3.36, 0.2, D * 2 + 0.16);
    b.box(1.68, FH, 0, 13.6, 0.16, D * 2 + 0.16); b.box(0, 2.76 + FH, 0, 10.24, 0.16, D * 2 + 0.16);
    for (const x of [-5.04, -1.68, 1.68, 5.04]) { b.box(x, 0, 0, 0.16, FH, D * 2 + 0.16); b.box(x, 2.76, 0, 0.16, FH, D * 2 + 0.16); } b.box(8.4, 0, 0, 0.16, FH, D * 2 + 0.16);
    b.box(1.68, 0, -D - 0.09, 13.6, FH, 0.1); b.box(0, 2.76, -D - 0.09, 10.24, FH, 0.1);
  });
  // a pitched roof over the left two thirds
  b.use({ color: dark, mat: "wood" }, () => { const y = 5.52, a = -5.35, c = 1.62, m = -1.86, h = 1.75, z = D + 0.3; b.quad([a, y, z], [m, y + h, z], [m, y + h, -z], [a, y, -z]); b.quad([m, y + h, z], [c, y, z], [c, y, -z], [m, y + h, -z]); });
  b.use({ color: out }, () => b.sheet(2, 1, (u, v) => [-4.95 + u * 6.2, 5.52 + v * (u === 0.5 ? 1.52 : Math.max(0, 1.52 * (1 - Math.abs(u - 0.5) * 2))), D + 0.02]));
  b.use({ color: "#ffd9a0", mat: "lamp", zone: 2 }, () => b.at(-1.86, 6.05, D + 0.04, [90, 0, 0], () => b.post(0, 0, 0, 0.3, 0.02, 0.3, 28)));
  b.use({ color: out }, () => b.box(-3.6, 6.2, -0.6, 0.5, 1.15, 0.5));

  // 1 flooring: hall with new boards, some still on the pile
  shell(1, "#d9c3a5", "#a86f3e", "wood");
  inRoom(1, () => {
    for (let i = 0; i < 4; i++) b.use({ color: ["#c08a52", "#b57d45", "#cc9a63", "#a86f3e"][i], mat: "wood" }, () => b.at(0.62, 0.02 + i * 0.03, 0.55, 8 - i * 5, () => b.box(0, 0, 0, 1.5, 0.026, 0.19)));
    b.at(-0.95, 0, -1.4, 0, () => { b.use({ color: "#7d4a52", mat: "wood" }, () => b.box(0, 0, 0, 0.94, 2.08, 0.06)); b.use({ color: "#d8a24a", mat: "gloss" }, () => b.ball(0.36, 1, 0.07, 0.035)); b.use({ color: "#f6efe6" }, () => { for (const s of [-1, 1]) b.box(s * 0.52, 0, 0, 0.1, 2.18, 0.09); b.box(0, 2.08, 0, 1.14, 0.1, 0.09); }); });
    b.at(0.72, 0, -1.38, 0, () => { P.table(b, { w: 1.1, d: 0.36, h: 0.78, top: "#7a4d2c" }); b.at(0.3, 0.78, 0, 0, () => P.plant(b, { h: 0.42, pot: "#d98a9b", n: 12, wide: 0.06 }), 0.8); }); b.at(0.72, 0, -D, 0, () => P.picture(b, 10, 0.62, 0.8, 1.3, "#7a4d2c", 0.04));
    P.pendant(b, { y: 1.85, top: FH, color: "#d98a9b" });
  });
  // 2 bedroom
  shell(2, "#8d6a94", "#c9a27a", "wood");
  inRoom(2, () => {
    b.at(-0.72, 0, -0.45, 0, () => P.bed(b, { w: 1.45, head: "#c9788b", cover: "#f3e9ee", throwOver: "#e0a94a" }));
    b.at(0.88, 0, -D, 0, () => { P.windowFrame(b, { w: 1.05, h: 1.5, y: 0.75, glass: "#3d4d80", frame: "#f6efe6" }); b.at(0, 0, 0.1, 0, () => P.slats(b, { w: 1.02, h: 2.24, to: 1.45, color: "#f6dcc0" })); b.at(0, 0, 0.18, 0, () => P.rod(b, 1.95, 2.42)); for (const s of [-1, 1]) b.move({ kind: "drawX", t: 1.4, dur: 0.6, v: [s * 0.9, 0, 0], d: 0.45 }, () => b.at(s * 0.6, 0.02, 0.18, 0, () => P.curtain(b, { w: 0.62, h: 2.38, folds: 6, color: "#e7a3ae" }))); });
    b.at(0.3, 0, -1.3, 0, () => { b.use({ color: "#7a4d2c", mat: "wood" }, () => b.box(0, 0, 0, 0.36, 0.46, 0.34)); b.use({ color: "#ffe0ad", mat: "lamp" }, () => b.lathe(0, 0, [[0.11, 0.64], [0.08, 0.8]])); b.use({ color: "#d8a24a", mat: "gloss" }, () => b.post(0, 0.46, 0, 0.03, 0.2)); });
    b.at(0.95, 0.006, 0.6, 0, () => P.rug(b, 1.0, 0.7, { cell: LEAVES }));
  });
  // 3 living room
  shell(3, "#c98276", "#8a5a36", "wood");
  inRoom(3, () => {
    b.at(0.05, 0.004, 0.15, 0, () => P.rug(b, 2.7, 1.75, { cell: CARPET }));
    b.at(0.12, 0, -1.02, 0, () => P.sofa(b, { w: 1.9, color: "#50325c", seats: 2, pillows: ["#f2b65a", "#e7a3ae"] }));
    b.at(1.28, 0, -1.2, 0, () => P.floorLamp(b, { shade: "#ffdca0" })); b.at(-1.12, 0, -0.95, 0, () => P.plant(b, { h: 0.8, pot: "#f2b65a" }));
    b.at(0.15, 0.015, 0.3, 0, () => P.table(b, { w: 0.9, d: 0.5, h: 0.36, top: "#6a4128" })); b.at(-0.15, 0, -D, 0, () => P.picture(b, ABSTRACT, 1.25, 0.8, 1.32, "#3a2440", 0.05));
    b.at(0.95, 0.0, 1.05, 0, () => b.at(0, 0, 0, 90, () => P.rolledRug(b, 0.95, 0.11, LEAVES)));
  });
  // 4 roof garden
  inRoom(4, () => {
    b.use({ color: "#3f8038", mat: "grass", zone: 4 }, () => b.box(0, 0, 0, W - 0.1, 0.05, D * 2 - 0.1));
    b.use({ color: out, zone: 0 }, () => { b.box(0, 0, -D, W + 0.16, 0.5, 0.1); b.box(W / 2 + 0.03, 0, 0, 0.1, 0.5, D * 2 + 0.16); });
    b.at(-0.9, 0.05, -1.1, 0, () => P.plant(b, { h: 1.5, pot: "#d98a9b", n: 22 })); b.at(1.15, 0.05, -1.05, 0, () => P.plant(b, { h: 1.2, pot: "#f2b65a", n: 18 })); b.at(1.25, 0.05, 0.9, 0, () => P.plant(b, { h: 0.8, pot: "#d98a9b", n: 16 }));
    b.at(0.1, 0.05, -0.35, 0, () => P.sofa(b, { w: 1.35, color: "#f3e9ee", seats: 2, pillows: ["#f2b65a", "#c9788b"] })); b.at(0.1, 0.05, 0.6, 0, () => P.table(b, { w: 0.6, d: 0.45, h: 0.34, top: "#b57d45" }));
    b.use({ color: "#3a2440" }, () => { b.box(-1.5, 0, -1.5, 0.05, 2.1, 0.05); b.box(1.5, 0, -1.5, 0.05, 2.1, 0.05); });
    b.use({ color: "#3a2440" }, () => b.pipe(Array.from({ length: 17 }, (_, i): V3 => [-1.5 + (i / 16) * 3, 2.08 - Math.sin((i / 16) * Math.PI) * 0.28, -1.5]), 0.006, 5)); b.use({ color: "#ffd48a", mat: "lamp" }, () => { for (let i = 1; i < 10; i++) b.ball(-1.5 + i * 0.3, 2.03 - Math.sin((i / 10) * Math.PI) * 0.28, -1.5, 0.045, 1, 10); });
  });
  // 5 interiors
  shell(5, "#4c6a70", "#6d4a35", "wood", true);
  inRoom(5, () => {
    b.at(-W / 2, 0, 0, 90, () => P.flutes(b, 3.1, FH, "#b9804a"));
    b.at(0.9, 0, -0.75, -32, () => P.sofa(b, { w: 0.95, color: "#e0a94a", seats: 1 })); b.at(-0.2, 0, -1.35, 0, () => { b.use({ color: "#b9804a", mat: "wood" }, () => b.box(0, 0.22, 0, 1.3, 0.42, 0.36, 0.01)); P.legs(b, 1.1, 0.24, 0.22); }); b.at(-0.2, 0, -D, 0, () => P.picture(b, CARPET, 0.72, 0.98, 1.05, "#d8a24a", 0.04));
    b.at(0.35, 0.006, 0.25, 0, () => P.rug(b, 1.5, 1.0, { cell: LEAVES })); P.pendant(b, { y: 1.75, top: FH, r: 0.3, color: "#e7a3ae" }); b.at(-0.62, 0.64, -1.35, 0, () => P.plant(b, { h: 0.5, pot: "#f3e9ee", n: 12, wide: 0.07 }), 0.7);
  });
  // 6 office and furniture
  shell(6, "#b9b4d6", "#7d7796", "fabric");
  inRoom(6, () => {
    b.at(-0.72, 0, -0.72, 0, () => P.desk(b, { w: 1.3, top: "#e2bd90" })); b.at(-0.72, 0, 0.12, 180, () => P.officeChair(b, "#c9788b"));
    b.at(0.62, 0, 0.35, 90, () => { P.desk(b, { w: 1.2, top: "#e2bd90" }); b.at(0, 0, 0.75, 180, () => P.officeChair(b, "#50325c")); });
    b.at(1.02, 0, -1.46, 0, () => P.shelf(b, { w: 0.95, h: 1.95, color: "#a8703f", books: ["#c9788b", "#50325c", "#f2b65a", "#f3e9ee", "#5f86a8"] })); b.at(-0.7, 0, -D, 0, () => P.picture(b, 6, 1.1, 0.7, 1.45, "#f6efe6", 0.03));
    P.pendant(b, { y: 1.95, top: FH, color: "#50325c" });
  });
  // 7 workshop
  shell(7, "#a8897a", "#8f8a86", "concrete");
  inRoom(7, () => {
    b.at(-0.35, 0, -0.95, 0, () => { P.table(b, { w: 1.9, d: 0.75, h: 0.82, top: "#c08a52", leg: "#7a4d2c" }); b.at(0.62, 0.82, 0, 20, () => P.toolbox(b, "#c9788b")); b.at(-0.1, 0.835, 0.15, 35, () => P.hammer(b)); b.at(-0.7, 0.82, 0, 12, () => P.chair(b, { color: "#f2b65a" }), 0.78); });
    b.at(0.75, 0, 0.45, -28, () => { b.move({ kind: "from", t: 6.5, dur: 0.7, v: [0, 0.5, 0] }, () => b.use({ color: "#1f6f78", mat: "fabric" }, () => b.box(0, 0.32, 0.05, 0.56, 0.16, 0.66, 0.06))); P.legs(b, 0.66, 0.6, 0.16); b.use({ color: "#1f6f78", mat: "fabric" }, () => { b.box(0, 0.15, 0, 0.8, 0.18, 0.76, 0.05); b.at(0, 0.2, -0.32, [-8, 0, 0], () => b.box(0, 0, 0, 0.78, 0.72, 0.17, 0.08)); for (const s of [-1, 1]) b.box(s * 0.36, 0.16, 0.02, 0.15, 0.44, 0.74, 0.07); }); });
    b.use({ color: "#5b3a2a", mat: "wood" }, () => b.box(-0.2, 1.35, -D + 0.03, 1.9, 0.85, 0.03)); b.use({ color: "#d7d2d8", mat: "gloss" }, () => { for (let i = 0; i < 6; i++) { b.box(-0.95 + i * 0.3, 1.55, -D + 0.07, 0.03, 0.42, 0.02); b.box(-0.95 + i * 0.3, 1.92, -D + 0.07, 0.1, 0.06, 0.03, 0.01); } });
    ["#c9788b", "#f2b65a", "#50325c"].forEach((c, i) => b.use({ color: c, mat: "fabric" }, () => b.at(1.35, 0.02 + i * 0.16, -1.35, [0, 0, 90], () => b.post(0.08, -0.1, 0, 0.075, 0.5)))); P.pendant(b, { y: 1.95, top: FH, color: "#e0a94a" });
  });
  // 8 cleaning: a bright bathroom
  shell(8, "#b5dbe0", "#eef4f4", "tile");
  inRoom(8, () => {
    b.use({ color: "#ffffff", mat: "gloss" }, () => { b.box(-0.72, 0.06, -1.0, 1.4, 0.5, 0.72, 0.16); b.box(0.85, 0.72, -1.36, 0.85, 0.14, 0.46, 0.05); }); b.use({ color: "#a9e3ee", mat: "glass" }, () => b.box(-0.72, 0.55, -1.0, 1.16, 0.014, 0.5));
    b.use({ color: "#b57d45", mat: "wood" }, () => b.box(0.85, 0.24, -1.38, 0.8, 0.46, 0.42)); b.use({ color: "#d8eef2", mat: "glass" }, () => b.at(0.85, 1.6, -D + 0.04, [90, 0, 0], () => b.post(0, 0, 0, 0.36, 0.02, 0.36, 30))); b.use({ color: "#d8a24a", mat: "gloss" }, () => { b.pipe([[0.85, 0.86, -1.5], [0.85, 1.06, -1.48], [0.85, 1.07, -1.34]], 0.016); b.pipe([[-1.25, 0.56, -1.35], [-1.25, 0.82, -1.3], [-1.12, 0.84, -1.15]], 0.016); });
    b.at(0.1, 0, 0.5, 0, () => P.bucket(b, "#e0a94a")); b.at(0.48, 0, 0.62, 25, () => P.spray(b, "#c9788b")); b.at(-0.45, 0, 0.42, -14, () => P.mop(b)); b.at(1.05, 0, 0.35, -60, () => P.vacuum(b, "#c9788b"), 0.85);
    b.at(-W / 2, 0, -0.3, 90, () => P.windowFrame(b, { w: 0.9, h: 1.0, y: 1.15, glass: "#3d4d80", frame: "#ffffff" }));
  });
  // garden in front
  b.at(-7.1, -0.2, 0.9, 0, () => P.plant(b, { h: 2.1, pot: "#6a4770", n: 26, wide: 0.15 }), 1.25); b.at(9.9, -0.2, 0.6, 0, () => P.plant(b, { h: 1.8, pot: "#6a4770", n: 24, wide: 0.15 }), 1.2);
}
const LIT = [0.55, 0.62, 0.85, 0.5, 0.5, 0.55, 0.42, 0.5];
export const house: SceneDef = {
  build: buildHouse,
  region: { wide: [0.36, 0.02, 0.64, 0.96], tall: [0, 0.02, 1, 0.55] },
  keys: [
    { t: 0, pos: [3.6, 4.4, 18.5], tgt: [1.85, 3.3, 0], f: 1.2 }, { t: 1, pos: [0.7, 1.55, 6.1], tgt: [0.05, 1.12, -0.5], f: 1.4 }, { t: 2, pos: [-2.7, 4.5, 6.0], tgt: [-3.3, 3.95, -0.5], f: 1.4 }, { t: 3, pos: [-2.5, 2.0, 5.8], tgt: [-3.3, 0.85, -0.3], f: 1.4 },
    { t: 4, pos: [5.4, 8.4, 6.6], tgt: [3.36, 6.25, -0.2], f: 1.4 }, { t: 5, pos: [1.0, 4.4, 6.0], tgt: [-0.05, 3.95, -0.6], f: 1.4 }, { t: 6, pos: [2.7, 1.85, 6.1], tgt: [3.36, 1.05, -0.4], f: 1.4 }, { t: 7, pos: [7.5, 1.8, 6.0], tgt: [6.7, 1.0, -0.4], f: 1.4 },
    { t: 8, pos: [4.1, 4.6, 6.0], tgt: [3.36, 3.85, -0.5], f: 1.4 }, { t: 9, pos: [-0.8, 4.4, 18], tgt: [1.7, 3.4, 0], f: 1.2 },
  ],
  look: (t) => ({
    top: mix(screen("#2a1738"), screen("#1d1230"), ramp(0, 9, t)), bottom: mix(screen("#c77f86"), screen("#6b3f66"), ramp(0, 8, t)), sun: [0.34, 0.42, 1], sunCol: [2.3, 1.75, 1.25], sky: [0.34, 0.28, 0.42], ground: [0.28, 0.2, 0.22], fog: [10, 30], center: [1.6, 3, 0], radius: 9.4, expo: 0.92, stars: 1, lampCol: [2.9, 1.95, 1.1],
    rooms: HOUSE.map((r, i) => ({ lamp: [r.x, r.y + r.h - 0.55, 0.15] as V3, min: [r.x - r.w / 2, r.y, -D] as V3, max: [r.x + r.w / 2, r.y + r.h, 9] as V3, glow: LIT[i] * (1 - 0.35 * ramp(0.3, 0.8, t)) * (1 - ramp(i + 0.3, i + 0.8, t)) + ramp(i + 0.3, i + 0.8, t) * (0.72 + 0.28 * (1 - ramp(i + 1.3, i + 1.8, t))) + 0.16 * ramp(8.4, 9, t) })),
    tones: [[0.8, 0.75, 1], ...HOUSE.map(() => [1, 0.95, 0.95] as V3)],
  }),
};

/* ───────────── 3. Eight doors, eight colours ───────────── */
const LEN = 5, WIDE = 5.2, HIGH = 3.3, R = 1.02, SPRING = 1.62;
const HUE = ["#c9674a", "#dc8f9a", "#97344d", "#6f9c5e", "#dba444", "#4583ad", "#bd7a4c", "#a5d3d3"];
const archY = (x: number) => SPRING + Math.sqrt(Math.max(0, R * R - x * x));
function wallWithDoor(b: Builder, z: number, front: string, backC: string, high = HIGH, wide = WIDE) {
  const face = (zz: number, color: string, n: number) => b.use({ color }, () => {
    for (const s of [-1, 1]) { const a = s > 0 ? R : -wide / 2, c = s > 0 ? wide / 2 : -R; if (n > 0) b.quad([a, 0, zz], [c, 0, zz], [c, high, zz], [a, high, zz]); else b.quad([c, 0, zz], [a, 0, zz], [a, high, zz], [c, high, zz]); }
    b.sheet(28, 1, (u, v) => { const x = (u * 2 - 1) * R; return [x, archY(x) + (high - archY(x)) * v, zz]; });
  });
  face(z + 0.15, front, 1); face(z - 0.15, backC, -1);
  b.use({ color: front }, () => { b.sheet(40, 1, (u, v) => { const p = u * 3 - 1, a = Math.PI * (1 - Math.min(1, Math.max(0, p))), x = Math.cos(a) * R, y = p < 0 ? SPRING * (1 + p) : p > 1 ? SPRING * (2 - p) : SPRING + Math.sin(a) * R; return [x, y, z + 0.15 - v * 0.3]; }); b.quad([-wide / 2, high, z + 0.15], [wide / 2, high, z + 0.15], [wide / 2, high, z - 0.15], [-wide / 2, high, z - 0.15]); });
}
function doorLeaves(b: Builder, z: number, color: string, t: number, ajar: number) {
  for (const s of [-1, 1]) b.move({ kind: "swing", t, dur: 0.55, v: [s * R, 0, z], d: (s * (100 - ajar) * Math.PI) / 180 }, () => b.at(s * R, 0, z, s * ajar, () => {
    for (const side of [-1, 1]) b.use({ color, mat: "wood" }, () => b.sheet(14, 10, (u, v) => { const a = (u * Math.PI) / 2, x = R * (1 - Math.cos(a)); return [-s * x, 0.02 + (SPRING + R * Math.sin(a) - 0.03) * v, side * 0.025]; }, (u, v) => [v * 2.6, u * 1.0]));
    b.use({ color, mat: "wood" }, () => { b.box(-s * (R - 0.012), 0.02, 0, 0.024, SPRING + R - 0.06, 0.05); for (const side of [-1, 1]) for (const y of [0.22, 1.1]) b.box(-s * R * 0.5, y, side * 0.03, R * 0.62, 0.72, 0.02, 0.006); });
    b.use({ color: "#e8c069", mat: "gloss" }, () => { for (const side of [-1, 1]) b.ball(-s * (R - 0.12), 1.0, side * 0.07, 0.04); });
  }));
}
function buildDoors(b: Builder) {
  b.use({ color: "#8a5a3c" }, () => b.quad([-WIDE / 2 - 0.1, -0.006, 0.3], [WIDE / 2 + 0.1, -0.006, 0.3], [WIDE / 2 + 0.1, -0.006, -8 * LEN - 0.12], [-WIDE / 2 - 0.1, -0.006, -8 * LEN - 0.12]));
  b.use({ color: "#d9c8b2", mat: "tile" }, () => b.quad([-14, 0, 16], [14, 0, 16], [14, 0, 0.15], [-14, 0, 0.15]));
  wallWithDoor(b, 0, "#c9674a", HUE[0], 4.4, 26); doorLeaves(b, 0, "#2f7fae", 0.28, 38);
  b.at(-2.35, 0, 0.9, 0, () => P.plant(b, { h: 1.9, pot: "#e9b94f", n: 24, wide: 0.15 }), 1.15); b.at(2.4, 0, 0.95, 0, () => P.plant(b, { h: 1.5, pot: "#2f7fae", n: 20, wide: 0.14 }), 1.15);
  for (let i = 0; i < 8; i++) {
    const z0 = -i * LEN, mid = z0 - LEN / 2, n = i + 1;
    b.use({ zone: n }, () => {
      b.use({ color: HUE[i] }, () => { const a = -WIDE / 2, c = WIDE / 2, y = HIGH, s = z0 - 0.15, e = z0 - LEN + 0.15; b.quad([a, 0, s], [a, 0, e], [a, y, e], [a, y, s]); b.quad([c, 0, e], [c, 0, s], [c, y, s], [c, y, e]); b.box(a - 0.1, HIGH - 0.02, mid, 0.2, 0.02, LEN); b.box(c + 0.1, HIGH - 0.02, mid, 0.2, 0.02, LEN); });
      const floor = (color: string, mat: "wood" | "tile" | "fabric" | "grass" | "concrete") => b.use({ color, mat }, () => b.quad([-WIDE / 2, 0, z0 + 0.15], [WIDE / 2, 0, z0 + 0.15], [WIDE / 2, 0, z0 - LEN + 0.15], [-WIDE / 2, 0, z0 - LEN + 0.15]));
      const right = (z: number, fn: () => void) => b.at(WIDE / 2, 0, mid + z, -90, fn), left = (z: number, fn: () => void) => b.at(-WIDE / 2, 0, mid + z, 90, fn), end = (x: number, fn: () => void) => b.at(x, 0, z0 - LEN + 0.15, 0, fn);
      if (i === 0) {
        const tones = ["#b8774a", "#c98a5b", "#a9683d", "#d09a6c"]; for (let r = 0; r < 13; r++) { let z = z0 - 0.15; [[1.2, 1.9, 1.6], [1.9, 1.5, 1.3], [0.8, 1.9, 2.0]][r % 3].forEach((l, k) => { b.use({ color: tones[(r * 5 + k * 3) % 4], mat: "wood" }, () => b.box(-WIDE / 2 + 0.2 + r * 0.4, -0.02, z - l / 2, 0.394, 0.03, l - 0.006)); z -= l; }); }
        right(-0.3, () => P.picture(b, 1, 1.5, 1.15, 1.15, "#8d3f28")); for (let k = 0; k < 5; k++) b.use({ color: tones[k % 4], mat: "wood" }, () => b.at(1.75 + k * 0.06, 0, mid - 1.55 + k * 0.05, [-9, -38 + k * 9, 0], () => b.box(0, 0, 0, 0.2, 2.1 - k * 0.16, 0.025))); b.at(1.6, 0.01, mid + 0.1, 82, () => { for (let k = 0; k < 3; k++) b.use({ color: tones[k], mat: "wood" }, () => b.at(0, k * 0.032, 0, k * 4 - 4, () => b.box(0, 0, 0, 1.5, 0.03, 0.2))); });
        left(0, () => P.picture(b, 10, 1.4, 1.1, 1.2, "#8d3f28"));
      } else if (i === 1) {
        floor("#f0d9d6", "tile"); right(0.15, () => { P.windowFrame(b, { w: 1.9, h: 2.0, y: 0.5, glass: "#cbe7f2", frame: "#fbf1ee" }); b.at(0, 0, 0.16, 0, () => P.rod(b, 3.1, 2.75)); for (const s of [-1, 1]) b.move({ kind: "drawX", t: 1.15, dur: 0.8, v: [s * 1.5, 0, 0], d: 0.35 }, () => b.at(s * 1.0, 0.02, 0.16, 0, () => P.curtain(b, { w: 1.0, h: 2.7, folds: 8, color: "#fff4ef" }))); });
        end(1.85, () => { P.windowFrame(b, { w: 0.95, h: 1.6, y: 0.9, glass: "#cbe7f2", frame: "#fbf1ee" }); b.move({ kind: "drop", t: 1.2, dur: 0.7, v: [0, 2.56, 0], d: 0.2 }, () => b.at(0, 0, 0.1, 0, () => P.slats(b, { w: 1.0, h: 2.55, to: 1.25, color: "#b65a6b" }))); }); left(0, () => P.picture(b, 2, 1.4, 1.1, 1.2, "#b65a6b")); end(-1.85, () => b.at(0, 0, 0.1, 0, () => P.rollerBlind(b, { w: 0.95, h: 2.5, to: 1.1, color: "#b65a6b" })));
        b.at(1.5, 0, mid - 1.2, -60, () => P.sofa(b, { w: 0.95, color: "#b65a6b", seats: 1 }));
      } else if (i === 2) {
        floor("#7c2940", "fabric"); b.at(0.5, 0.004, mid - 0.15, 90, () => P.rug(b, 3.3, 2.2, { cell: CARPET })); right(0.2, () => b.at(0, 0.35, 0.03, 0, () => b.use({ mat: "rug", cell: CARPET }, () => b.quad([-0.9, 0, 0], [0.9, 0, 0], [0.9, 2.6, 0], [-0.9, 2.6, 0], [0, 0, 1, 1]))));
        [0, 1, 2].forEach((k) => b.at(2.1 - (k === 2 ? 0.16 : k * 0.34), k === 2 ? 0.27 : 0.0, mid - 1.5, 0, () => P.rolledRug(b, 1.5, 0.16, k === 1 ? LEAVES : CARPET))); left(0, () => P.picture(b, 3, 1.4, 1.1, 1.2, "#4f1526")); b.at(1.95, 0, mid + 1.0, -90, () => P.sofa(b, { w: 0.95, color: "#e2b65c", seats: 1 }));
      } else if (i === 3) {
        floor("#437f38", "grass"); right(0, () => P.picture(b, 4, 1.5, 1.15, 1.15, "#f3efe2")); b.at(1.75, 0, mid - 1.3, 12, () => P.grassRoll(b, 1.6, 0.24)); b.at(2.15, 0, mid + 0.1, 0, () => P.plant(b, { h: 1.6, pot: "#f3efe2", n: 22, wide: 0.14 })); b.at(1.2, 0, mid - 1.95, 0, () => P.plant(b, { h: 1.0, pot: "#e9b94f", n: 16 })); left(0, () => P.picture(b, 8, 1.4, 1.1, 1.2, "#f3efe2"));
        b.at(1.35, 0, mid - 0.2, -50, () => P.chair(b, { color: "#f3efe2", frame: "#8a5a36" })); b.use({ color: "#f3efe2", mat: "gloss" }, () => b.ball(0.35, 0.12, mid - 1.1, 0.12));
      } else if (i === 4) {
        floor("#c7ab7c", "concrete"); right(0.2, () => { b.at(-1.15, 0, 0, 0, () => P.flutes(b, 1.5, HIGH - 0.1, "#9c6330")); b.use({ color: "#b27a1f", mat: "paper" }, () => b.quad([-0.3, 0, 0.01], [2.2, 0, 0.01], [2.2, HIGH, 0.01], [-0.3, HIGH, 0.01])); b.at(0.9, 0, 0.02, 0, () => P.picture(b, ABSTRACT, 1.0, 1.2, 1.1, "#5f3d17")); });
        b.at(1.75, 0, mid - 1.35, 14, () => P.glassWall(b, 1.4, 2.2)); b.at(1.6, 0, mid + 0.25, -70, () => P.sofa(b, { w: 0.95, color: "#7d3f1d", seats: 1 })); left(0, () => P.picture(b, 14, 1.4, 1.1, 1.2, "#5f3d17")); b.at(0.9, 0, mid - 0.4, 0, () => P.floorLamp(b, { h: 1.6, shade: "#fff3dd" }));
      } else if (i === 5) {
        floor("#b98a5c", "wood"); b.at(1.95, 0, mid - 0.1, -90, () => P.sofa(b, { w: 2.2, color: "#f2ede2", seats: 3, pillows: ["#e9b94f", "#c9674a", "#e9b94f"] })); b.at(0.95, 0.003, mid - 0.1, 90, () => P.rug(b, 1.9, 1.2, { cell: LEAVES })); b.at(0.95, 0.014, mid - 0.1, 90, () => P.table(b, { w: 0.9, d: 0.5, h: 0.36, top: "#7a4d2c" })); right(-0.1, () => P.picture(b, 7, 1.5, 1.0, 1.35, "#1f4f70"));
        b.at(1.75, 0, mid - 1.75, 0, () => P.shelf(b, { w: 1.1, h: 2.1, color: "#8e5c34" })); left(0, () => P.picture(b, 6, 1.4, 1.1, 1.2, "#1f4f70")); b.at(2.1, 0, mid + 1.5, 0, () => P.floorLamp(b, { h: 1.6 }));
      } else if (i === 6) {
        floor("#d8b08a", "tile"); b.at(1.5, 0, mid - 0.9, -18, () => { P.table(b, { w: 1.7, d: 0.8, h: 0.8, top: "#8a5a36", leg: "#5b3a2a" }); b.at(0.5, 0.8, 0.05, 15, () => P.toolbox(b, "#2f7fae")); b.at(-0.15, 0.815, 0.15, 35, () => P.hammer(b)); });
        const y = 0.0; b.at(1.35, y, mid + 0.6, -48, () => { P.legs(b, 0.66, 0.6, 0.16); b.use({ color: "#2f7f86", mat: "fabric" }, () => { b.box(0, 0.15, 0, 0.8, 0.18, 0.76, 0.05); for (const s of [-1, 1]) b.move({ kind: "from", t: 6.35, dur: 0.8, v: [s * 0.45, 0.12, 0] }, () => b.box(s * 0.36, 0.16, 0.02, 0.15, 0.44, 0.74, 0.07)); b.move({ kind: "from", t: 6.45, dur: 0.8, v: [0, 0.6, 0] }, () => b.box(0, 0.32, 0.05, 0.56, 0.16, 0.66, 0.06)); b.move({ kind: "from", t: 6.35, dur: 0.8, v: [0, 0.3, -0.5] }, () => b.at(0, 0.2, -0.32, [-8, 0, 0], () => b.box(0, 0, 0, 0.78, 0.72, 0.17, 0.08))); }); });
        right(0, () => P.picture(b, 9, 1.5, 1.15, 1.25, "#5b3a2a")); left(0, () => P.picture(b, 7, 1.4, 1.1, 1.2, "#5b3a2a")); ["#c9674a", "#e9b94f", "#4583ad", "#97344d"].forEach((c, k) => b.use({ color: c, mat: "fabric" }, () => b.at(2.35, 0, mid - 1.4 - k * 0.2, [0, 0, 5], () => b.post(0, 0, 0, 0.075, 1.25 - k * 0.1))));
      } else {
        floor("#eef7f6", "tile"); right(0, () => { P.windowFrame(b, { w: 2.2, h: 1.9, y: 0.7, glass: "#e3f6fb", frame: "#ffffff" }); }); b.at(1.45, 0, mid - 0.4, 0, () => P.bucket(b, "#e9b94f"), 1.15); b.at(1.05, 0, mid - 0.15, 25, () => P.spray(b, "#c9674a"), 1.25); b.at(1.8, 0, mid - 0.75, -16, () => P.mop(b), 1.15); b.at(1.4, 0, mid - 1.6, -30, () => P.vacuum(b, "#c9674a"), 1.15); left(0, () => P.picture(b, 9, 1.4, 1.1, 1.2, "#ffffff")); b.at(2.2, 0, mid + 1.2, 0, () => P.plant(b, { h: 1.3, pot: "#ffffff", n: 18 }));
        b.use({ color: "#ffffff", mat: "fabric" }, () => { for (let k = 0; k < 4; k++) b.box(0.55, k * 0.07, mid - 1.5, 0.42, 0.066, 0.3, 0.03); });
      }
    });
    const next = HUE[i + 1] ?? "#ffffff"; wallWithDoor(b, z0 - LEN, HUE[i], next); doorLeaves(b, z0 - LEN, i === 7 ? "#e9b94f" : next, n + 0.28, 30);
  }
  // the garden at the end
  const g = -8 * LEN; b.use({ color: "#4d8a40", mat: "grass" }, () => b.quad([-30, -0.01, g - 0.1], [30, -0.01, g - 0.1], [30, -0.01, g - 60], [-30, -0.01, g - 60]));
  for (let k = 0; k < 12; k++) { const s = k % 2 ? 1 : -1; b.at(s * (2.6 + b.rnd() * 5), 0, g - 3.5 - k * 1.1, 0, () => P.plant(b, { h: 2.2 + b.rnd(), pot: k % 3 ? "#c9674a" : "#e9b94f", n: 24, wide: 0.17 }), 1.3 + b.rnd() * 0.4); }
  b.at(1.5, 0, g - 5.2, -20, () => P.sofa(b, { w: 1.9, color: "#ffffff", seats: 2, pillows: ["#c9674a", "#4583ad"] })); b.at(0.6, 0.0, g - 4.0, 10, () => P.table(b, { w: 0.9, d: 0.5, h: 0.36, top: "#b98a5c" }));
}
const TONE: V3[] = [[1, 1, 1], [1.15, 0.95, 0.85], [1.12, 0.96, 0.97], [1.2, 0.85, 0.88], [0.95, 1.1, 0.9], [1.15, 1.02, 0.78], [0.88, 1, 1.15], [1.12, 0.98, 0.86], [0.96, 1.05, 1.08]];
const stand = (n: number) => -(n - 1) * LEN + 0.55;
export const doors: SceneDef = {
  build: buildDoors,
  region: { wide: [0.26, 0, 0.74, 1], tall: [0, 0, 1, 0.6] },
  keys: [{ t: 0, pos: [-0.9, 1.55, 7.4], tgt: [0.1, 1.75, 0], f: 1.0 }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ t: n, pos: [-0.45, 1.5, stand(n)] as V3, tgt: [0.62, 1.22, stand(n) - 4.2] as V3, f: 0.82 })), { t: 9, pos: [-0.3, 1.5, -8 * LEN - 0.4], tgt: [0.5, 1.2, -8 * LEN - 6], f: 0.95 }],
  look: (t) => {
    const z = t < 1 ? 7.4 + (stand(1) - 7.4) * t : stand(Math.min(8, t)) - (t > 8 ? (t - 8) * 6 : 0);
    return { top: screen("#6fb6dc"), bottom: screen("#dff1f6"), sun: [-0.46, 0.84, 0.3], sunCol: [2.0, 1.75, 1.42], sky: [0.5, 0.57, 0.66], ground: [0.36, 0.3, 0.27], fog: [26, 60], center: [0, 1, z - 4.5], radius: 8.2, expo: 0.88, tones: TONE };
  },
};

/* ───────────── 4. The turning showroom ───────────── */
const STEP = Math.PI / 4;
function buildRing(b: Builder) {
  const cells = [1, 2, 3, 4, 14, 7, 9, 12], copper = "#a85c38";
  b.use({ color: "#2b1f19", mat: "wood" }, () => { b.lathe(0, 0, [[0, 0.1], [4.75, 0.1], [4.75, 0.1], [4.8, 0.0]], 96); }); b.use({ color: copper, mat: "gloss" }, () => { b.lathe(0, 0, [[4.8, 0.085], [4.83, 0.085], [4.83, 0.02], [4.8, 0.02]], 96); b.lathe(0, 0, [[3.42, 3.2], [3.46, 3.2], [3.46, 3.26], [3.42, 3.26], [3.42, 3.2]], 96); b.post(0, 0.1, 0, 0.09, 3.1); for (let k = 0; k < 8; k++) b.at(0, 3.23, 0, k * 45 + 22.5, () => b.pipe([[0, 0, 0], [0, 0, 3.44]], 0.014, 6)); });
  b.use({ color: "#ffe2b8", mat: "lamp" }, () => b.lathe(0, 0, [[0.5, 3.0], [0.5, 2.96], [0.42, 2.96]], 40)); b.use({ color: "#1d4b42", mat: "fabric" }, () => b.lathe(0, 0, [[0.62, 0.1], [0.62, 0.5], [0.6, 0.54], [0.2, 0.55]], 40));
  cells.forEach((cell, i) => b.move({ kind: "ring", v: [0, 0, 0], d: i * STEP, t: -2 }, () => {
    const r = 3.42, half = 0.335;
    for (const s of [1, -1]) b.use({ mat: "photo", cell }, () => b.sheet(28, 8, (u, v) => { const a = (u - 0.5) * 2 * half, q = r + (s > 0 ? 0.012 : 0) + Math.sin(u * 9 + v * 2) * 0.012 * (1 - v); return [Math.sin(a) * q, 0.42 + v * 2.62, Math.cos(a) * q]; }));
    b.use({ color: copper, mat: "gloss" }, () => { for (const y of [0.38, 3.04]) b.pipe(Array.from({ length: 13 }, (_, k): V3 => { const a = (k / 12 - 0.5) * 2 * half; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), 0.022, 8); for (const k of [-0.8, 0.8]) b.pipe([[Math.sin(half * k) * r, 3.04, Math.cos(half * k) * r], [Math.sin(half * k) * r, 3.23, Math.cos(half * k) * r]], 0.006, 5); });
    b.at(0, 0.1, r, 0, () => {
      if (i === 0) { const t = ["#b8804c", "#8e5c34", "#d3a874", "#6a4128", "#c79a6a"]; t.forEach((c, k) => b.use({ color: c, mat: "wood" }, () => b.at(0.62, k * 0.034, 0.62, -28 + k * 14, () => b.box(0, 0, 0, 1.25, 0.032, 0.19)))); }
      if (i === 1) { b.at(1.0, 0, 0.28, -18, () => { b.use({ color: copper, mat: "gloss" }, () => { for (const s of [-1, 1]) b.post(s * 0.42, 0, 0, 0.014, 1.75); }); P.rod(b, 0.95, 1.75, copper); P.slats(b, { w: 0.78, h: 1.68, to: 0.5, color: "#dfe9e0", gap: 0.055 }); }); b.at(-0.98, 0, 0.25, 14, () => { P.rod(b, 0.7, 1.75, copper); b.use({ color: copper, mat: "gloss" }, () => { for (const s of [-1, 1]) b.post(s * 0.33, 0, 0, 0.014, 1.75); }); P.curtain(b, { w: 0.56, h: 1.72, folds: 6, color: "#a7c4b5" }); }); }
      if (i === 2) { b.at(0.15, 0.002, 0.78, 0, () => P.rug(b, 1.9, 0.95, { cell: CARPET })); b.at(0.98, 0, 0.55, 90, () => b.at(0, 0, 0, 90, () => P.rolledRug(b, 0.8, 0.13, LEAVES))); }
      if (i === 3) { b.use({ color: "#3b7436", mat: "grass" }, () => b.box(0.1, 0, 0.72, 2.1, 0.05, 0.9, 0.01)); b.at(0.85, 0.05, 0.75, 70, () => P.grassRoll(b, 0.75, 0.16)); b.at(-0.85, 0.05, 0.55, 0, () => P.plant(b, { h: 0.9, pot: copper, n: 18 })); }
      if (i === 4) { b.at(0.98, 0, 0.32, -20, () => P.flutes(b, 0.7, 1.7, "#b8804c")); b.at(-0.95, 0, 0.32, 18, () => b.use({ color: "#2c6a5d", mat: "paper" }, () => { b.use({ mat: "gloss" }, () => b.box(0, 0, 0, 0.75, 1.7, 0.03)); b.quad([-0.37, 0, 0.018], [0.37, 0, 0.018], [0.37, 1.7, 0.018], [-0.37, 1.7, 0.018]); })); b.at(0.2, 0, 0.75, 0, () => P.floorLamp(b, { h: 1.1, metal: copper })); }
      if (i === 5) { b.at(0.12, 0, 0.72, 0, () => P.sofa(b, { w: 1.75, color: "#2c6a5d", seats: 2, pillows: ["#d98b5f", "#dfe9e0"] })); }
      if (i === 6) { b.at(0.35, 0, 0.72, -20, () => P.sofa(b, { w: 0.92, color: "#d98b5f", seats: 1 })); b.at(-0.55, 0, 0.85, 12, () => P.toolbox(b, "#2c6a5d")); b.at(-0.5, 0.01, 1.12, 30, () => P.hammer(b)); }
      // The cleaning tools come out for their own chapter only, so they never stand beside the floors.
      if (i === 7) b.move({ kind: "ring", v: [0, -0.1, -r], d: i * STEP, t: 7, dur: 0.6 }, () => { b.at(0.55, 0, 0.75, 0, () => P.bucket(b, "#d98b5f")); b.at(0.2, 0, 0.9, 20, () => P.spray(b, "#a7c4b5")); b.at(0.9, 0, 0.6, -14, () => P.mop(b)); b.at(-0.62, 0, 0.62, 40, () => P.vacuum(b, "#2c6a5d"), 0.85); });
    });
  }));
  b.floorFrom = b.i.length;
  b.use({ color: "#2a1d17", mat: "ground" }, () => b.quad([-40, 0, 40], [40, 0, 40], [40, 0, -40], [-40, 0, -40]));
}
export const ring: SceneDef = {
  build: buildRing,
  region: { wide: [0.38, 0.03, 0.62, 0.94], tall: [0, 0.03, 1, 0.55] },
  spin: (t) => -STEP * (t < 1 ? 2 - 2 * t : Math.min(t, 8) - 1 + Math.max(0, t - 8) * 1.6),
  keys: [{ t: 0, pos: [2.6, 3.1, 12.6], tgt: [0, 1.45, 0.6], f: 1.26 }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ t: n, pos: [0.5, 1.75, 10.1] as V3, tgt: [0.08, 1.52, 4] as V3, f: 1.28 })), { t: 9, pos: [0, 6.2, 12.6], tgt: [0, 1.2, 0.4], f: 1.2 }],
  look: () => ({
    top: screen("#1a120e"), bottom: screen("#4a362b"), sun: [0.4, 0.75, 1], sunCol: [2.1, 1.75, 1.35], sky: [0.36, 0.4, 0.38], ground: [0.22, 0.17, 0.13], fog: [5.5, 15], center: [0, 1.4, 1.2], radius: 6.6, expo: 0.95, mirror: true,
  }),
};

export const SCENES = { build: room, house, doors, ring };
export type SceneId = keyof typeof SCENES;
