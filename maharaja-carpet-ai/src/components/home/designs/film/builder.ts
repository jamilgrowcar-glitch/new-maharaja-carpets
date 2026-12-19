/*
 * Builds the shapes of the 3D homepages: boxes, round shapes, cloth, rolls and so on, all in metres.
 * Every point also knows its material, its colour, the room it belongs to and how it moves while the visitor scrolls.
 */
export type V3 = [number, number, number];

/** What a surface is made of. The numbers are used in the drawing program (engine.ts). */
export const MAT = { plain: 0, wood: 1, fabric: 2, photo: 3, gloss: 4, glass: 5, lamp: 6, grass: 7, tile: 8, paper: 9, rug: 10, concrete: 11, leaf: 12, ground: 13 } as const;
export type Material = keyof typeof MAT;

/**
 * Movements. `t` is when it starts and `dur` how long it takes, counted in chapters of the page.
 * ring: stands on the turning floor at angle `d` and grows out of it.
 * from: arrives from `v` away. grow: grows out of point `v`. drop: comes down from `v`, starting at part `d`.
 * lay: appears from x = v.x over `d` metres. roll: the roll that lays it. swing: turns `d` around the upright line at `v`.
 * ring: stands on a turntable around `v` at angle `d`. leave: goes `v` away. drawX and drawZ: a curtain that is drawn, starting at part `d`.
 */
const KIND = { none: 0, from: 1, grow: 2, drop: 3, lay: 4, roll: 5, swing: 6, ring: 7, leave: 8, drawX: 9, drawZ: 10 } as const;
export type Move = { kind: keyof typeof KIND; t?: number; dur?: number; v: V3; d?: number };
export type Style = { color?: string; mat?: Material; cell?: number; zone?: number };

/** Numbers stored for every point. */
export const STRIDE = 21;

export function rgb(hex: string): V3 {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.pow(c / 255, 2.2)) as V3;
}

type Matrix = number[]; // three rows of four
const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
function times(a: Matrix, b: Matrix): Matrix {
  const o: Matrix = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  return o;
}
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export class Builder {
  v: number[] = [];
  i: number[] = [];
  /** Points from here on belong to the mirror floor, which is drawn last. */
  floorFrom = -1;
  private m: Matrix = IDENTITY;
  private s = { color: [1, 1, 1] as V3, mat: 0, cell: 0, zone: 0 };
  private a = { kind: 0, t: 0, dur: 1, v: [0, 0, 0] as V3, d: 0 };
  private seed = 7;

  /** The same "random" numbers on every visit. */
  rnd = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };

  /** Everything made inside `fn` stands at x, y, z and is turned (in degrees) and sized. */
  at(x: number, y: number, z: number, turn: number | V3, fn: () => void, size = 1) {
    const keep = this.m, [rx, ry, rz] = (typeof turn === "number" ? [0, turn, 0] : turn).map((d) => (d * Math.PI) / 180);
    const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    const s = size;
    this.m = times(times(times(times(keep, [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]), [c, 0, d, 0, 0, 1, 0, 0, -d, 0, c, 0]), [1, 0, 0, 0, 0, a, -b, 0, 0, b, a, 0]), [e * s, -f * s, 0, 0, f * s, e * s, 0, 0, 0, 0, s, 0]);
    fn();
    this.m = keep;
  }
  /** Colour and material for everything made inside `fn`. */
  use(s: Style, fn: () => void) { const keep = this.s; this.s = { ...keep, ...(s.color && { color: rgb(s.color) }), ...(s.mat && { mat: MAT[s.mat] }), ...(s.cell !== undefined && { cell: s.cell }), ...(s.zone !== undefined && { zone: s.zone }) }; fn(); this.s = keep; }
  /** Movement for everything made inside `fn`. */
  move(a: Move, fn: () => void) {
    const keep = this.a, way = a.kind === "from" || a.kind === "leave";
    this.a = { kind: KIND[a.kind], t: a.t ?? 0, dur: a.dur ?? 1, v: way ? this.dir(a.v, false) : this.point(a.v), d: a.d ?? 0 };
    fn();
    this.a = keep;
  }
  private point(p: V3): V3 { const m = this.m; return [0, 4, 8].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3]) as V3; }
  private dir(p: V3, one = true): V3 { const m = this.m; const o = [0, 4, 8].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2]) as V3; return one ? unit(o) : o; }

  /** One point. Returns its number. */
  vertex(p: V3, n: V3, u: number, w: number) {
    const P = this.point(p), N = this.dir(n), { s, a } = this, k = this.v.length / STRIDE;
    this.v.push(P[0], P[1], P[2], s.mat, N[0], N[1], N[2], s.zone, s.color[0], s.color[1], s.color[2], s.cell, u, w, a.t, a.dur, a.v[0], a.v[1], a.v[2], a.kind, a.d);
    return k;
  }
  /** A bent sheet: `at` gives the place for u and v from 0 to 1. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => V3, uv: (u: number, v: number) => [number, number] = (u, v) => [u, v]) {
    const e = 0.002, base = this.v.length / STRIDE;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, a = at(Math.min(1, u + e), v), b = at(Math.max(0, u - e), v), c = at(u, Math.min(1, v + e)), d = at(u, Math.max(0, v - e));
      const x: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y: V3 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n = unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]), q = uv(u, v);
      this.vertex(at(u, v), n, q[0], q[1]);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = base + i * (nv + 1) + j; this.i.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); }
  }
  /** Flat four-sided face, seen from the side where a, b, c, d run anticlockwise. */
  quad(a: V3, b: V3, c: V3, d: V3, uv?: [number, number, number, number]) {
    const x: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y: V3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]), w = Math.hypot(...x), h = Math.hypot(...y), q = uv ?? [0, 0, w, h];
    const k = this.vertex(a, n, q[0], q[1]); this.vertex(b, n, q[2], q[1]); this.vertex(c, n, q[2], q[3]); this.vertex(d, n, q[0], q[3]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Box standing at height y, centred on x and z. `r` rounds the edges, as on cushions. The wood grain follows the longest side. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    const H: V3 = [w / 2, h / 2, d / 2], cy = y + h / 2;
    const long = w >= h && w >= d ? 0 : d >= h ? 2 : 1, off = this.rnd() * 9;
    r = Math.min(r, H[0], H[1], H[2]);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const p = (ax + 1) % 3, q = (ax + 2) % 3, line = (k: number) => (r ? [-H[k], -H[k] + r * 0.35, -H[k] + r, H[k] - r, H[k] - r * 0.35, H[k]] : [-H[k], H[k]]);
      const A = line(p), B = line(q), base = this.v.length / STRIDE, along = p === long ? 0 : q === long ? 1 : 0;
      for (const a of A) for (const b of B) {
        const c: V3 = [0, 0, 0]; c[ax] = sg * H[ax]; c[p] = a; c[q] = b;
        const n: V3 = [0, 0, 0]; let out = c;
        if (r) {
          const core = c.map((e, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, e))) as V3, g = unit([c[0] - core[0], c[1] - core[1], c[2] - core[2]]);
          n[0] = g[0]; n[1] = g[1]; n[2] = g[2]; out = [core[0] + g[0] * r, core[1] + g[1] * r, core[2] + g[2] * r];
        } else n[ax] = sg;
        this.vertex([out[0] + x, out[1] + cy, out[2] + z], n, (along ? b : a) + off, (along ? a : b) + off * 0.37);
      }
      const m = B.length;
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < m - 1; j++) { const k = base + i * m + j; if (sg > 0) this.i.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); else this.i.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
    }
  }
  /** Round shape turned around an upright line, from a list of [radius, height]. Sharp edges need the point twice. */
  lathe(x: number, z: number, line: [number, number][], seg = 20) {
    const base = this.v.length / STRIDE, n = line.length;
    for (let j = 0; j <= seg; j++) for (let i = 0; i < n; i++) {
      const a = (j / seg) * Math.PI * 2, [r, y] = line[i];
      let p = line[Math.max(0, i - 1)], q = line[Math.min(n - 1, i + 1)];
      if (p[0] === r && p[1] === y) p = line[i]; if (q[0] === r && q[1] === y) q = line[i];
      const dr = q[0] - p[0], dy = q[1] - p[1], g = unit([dy, -dr, 0]);
      this.vertex([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a) * g[0], g[1], Math.sin(a) * g[0]], (j / seg) * 3, y);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) { const k = base + j * n + i; this.i.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  }
  /** Upright tube or disc with closed ends. */
  post(x: number, y: number, z: number, r: number, h: number, r2 = r, seg = 16) { this.lathe(x, z, [[0, y], [r, y], [r, y], [r2, y + h], [r2, y + h], [0, y + h]], seg); }
  ball(x: number, y: number, z: number, r: number, flat = 1, seg = 18) {
    const l: [number, number][] = []; for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * Math.PI; l.push([Math.cos(a) * r, y + Math.sin(a) * r * flat]); }
    this.lathe(x, z, l, seg);
  }
  /** A pipe through the given points, for hoses, handles and lamp arms. */
  pipe(pts: V3[], r: number, seg = 8) {
    const n = pts.length, base = this.v.length / STRIDE;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const x = unit([u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]]), y: V3 = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
      for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q: V3 = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; this.vertex([pts[i][0] + q[0] * r, pts[i][1] + q[1] * r, pts[i][2] + q[2] * r], q, i * 0.1, j / seg); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const k = base + i * (seg + 1) + j; this.i.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); }
  }
  /** Carpet, grass or wallpaper on a roll, lying along z with its middle at x, z. */
  roll(x: number, y: number, z: number, r: number, len: number, inner = 0.04, turns = 5) {
    const seg = turns * 26, at = (u: number, o: number): [number, number] => { const a = u * turns * Math.PI * 2, q = inner + (r - inner) * u - o; return [x + Math.cos(a) * q, y + r + Math.sin(a) * q]; };
    const th = ((r - inner) / turns) * 0.62;
    this.sheet(seg, 1, (u, v) => { const p = at(u, 0); return [p[0], p[1], z + (v - 0.5) * len]; }, (u, v) => [1 - Math.min(1, (1 - u) * 2.2), v]);
    for (const s of [-1, 1]) this.sheet(seg, 1, (u, v) => { const p = at(u, v * th); return [p[0], p[1], z + (s * len) / 2]; }, (u, v) => [u, v * 0.02]);
  }
}
