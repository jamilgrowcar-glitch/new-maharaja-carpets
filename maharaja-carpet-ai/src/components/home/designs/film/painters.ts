/* Chooses what is drawn on the canvas of a 3D homepage. Loaded by the browser only when such a design is in use. */
import { path, pick, start, type Camera, type V3 } from "./engine";
import { HOUSE, SCENES, type SceneId } from "./scenes";
import type { Painter, Shot } from "./run";

const turnAround = (c: V3, p: V3, a: number): V3 => { const x = p[0] - c[0], z = p[2] - c[2], s = Math.sin(a), k = Math.cos(a); return [c[0] + x * k + z * s, p[1], c[2] + z * k - x * s]; };

export async function scenePainter(canvas: HTMLCanvasElement, id: SceneId): Promise<Painter> {
  const def = SCENES[id], engine = await start(canvas, def, "/design-scenes/atlas.webp");
  const setting = (s: Shot) => {
    const tall = s.tall, c = path((tall && def.tall) || def.keys, s.camT), region = tall ? def.region.tall : def.region.wide;
    // In the rooms the visitor looks around; everywhere else the visitor walks around the scene.
    const cam: Camera = id === "ring" ? c : id === "doors" ? { ...c, tgt: turnAround(c.pos, c.tgt, s.yaw) } : { ...c, pos: turnAround(c.tgt, c.pos, -s.yaw) };
    return { cam, region };
  };
  return {
    turn: id === "ring" ? 40 : id === "doors" ? 0.5 : 0.6,
    draw: (s) => engine.draw({ ...setting(s), t: s.t, spin: (def.spin?.(s.t) ?? 0) + (id === "ring" ? s.yaw : 0), w: s.w, h: s.h, scale: s.scale }),
    pick: id === "house" ? (x, y, s) => {
      const { cam, region } = setting(s), [hx, hy] = pick(cam, region, s.w, s.h, x, y, 1.65);
      const n = HOUSE.findIndex((r) => Math.abs(hx - r.x) < r.w / 2 && hy > r.y && hy < r.y + r.h);
      return n < 0 ? undefined : n + 1;
    } : id === "doors" ? (_x, _y, s) => Math.min(9, Math.floor(s.camT + 0.5) + 1) : undefined,
    stop: engine.stop,
  };
}