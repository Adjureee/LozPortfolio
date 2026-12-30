import { AMBER, Cloud, KIND, pack, rnd, type Scene } from "../engine/cloud";
import { Pass, WIDE, type Shape } from "../engine/pass";
import { lettering } from "../engine/photo";
import { circle, edge, rule, type Dot } from "./parts";

/** A technology as it is drawn: its mark on a field of 24 by 24, or only its name. */
export type Mark = { name: string; hue?: string; d?: string };
/** `face` is the part of the card that the photo and the words lie on: left, top, width and height, counted from the end of the strap. */
export type Card = { scene: Scene; pass: Pass; shape: Shape; face: [x: number, y: number, w: number, h: number] };

/** Room for the slot above the photo, and half the width of the strap. */
const HEAD = 4.4, STRAP = 2.3;
/** The face of the card: a dark blue grey that light hardly touches. */
const MATT = pack([0.048, 0.079, 0.127]);

/** Which dots of a field of n by n belong to a mark, 0 to 1. */
function dotted({ name, d }: Mark, n: number, font: string): Float32Array {
  if (!d) return lettering(name, n, n, font, 3);
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  c.canvas.width = c.canvas.height = n;
  c.scale(n / 24, n / 24);
  c.fill(new Path2D(d));
  const { data } = c.getImageData(0, 0, n, n);
  return Float32Array.from({ length: n * n }, (_, i) => data[i * 4 + 3] / 255);
}

/** The colour of a mark, held back towards steel and never so dark that it is lost. */
function calmed(hue: string): number {
  const rgb = [0, 2, 4].map((i) => parseInt(hue.slice(i, i + 2), 16) / 255), top = Math.max(...rgb, 0.1);
  return pack([0, 1, 2].map((i) => (rgb[i] / top) * 0.74 + [0.86, 0.9, 0.96][i] * 0.26) as [number, number, number]);
}

/**
 * The owner's card on a strap, and around it room for the marks of what the projects are made with.
 * `fine` is how many dots a mark has across, `tall` how many units high the free part of the window is.
 */
export function card(key: string, marks: Mark[], font: string, fine: number, small: boolean, tall: number): Card {
  const cloud = new Cloud(), shape: Shape = small ? { w: 26, h: 34, clasp: 4.6, pivot: 18 } : { w: 26, h: 41.5, clasp: 5.4, pivot: tall * 0.22 }, { w, h, clasp } = shape, need: [number, number] = [78, tall];
  const engine = new Pass(shape, need, marks.length), at: Dot = (u, v, out, cell, tone, hue = 0) => cloud.add(u, v, out, cell, tone, KIND.layer, -1, hue);

  /* the strap: a twill between two hems, with one warm thread */
  for (let j = 0, rows = Math.round(tall * 1.5); j <= rows; j++) for (let i = -6; i <= 6; i++) {
    const hem = Math.abs(i) === 6, thread = i === 0, weave = (((i + j) % 4) + 4) % 4 < 2;
    cloud.add((i / 6) * STRAP, j / rows, 0, hem ? 0.36 : 0.33, hem ? 0.78 : thread ? 0.74 : weave ? 0.5 : 0.25, KIND.strap, -1, thread ? AMBER : 0);
  }

  /* where it is folded over and riveted, the swivel under it, and the hook that goes through the slot */
  for (let y = 0.5; y > -1.5; y -= 0.3) rule(at, -2.6, y, 2.6, y, 0.35, 0.3, 0.3, y > 0.3 || y < -1.2 ? 0.95 : 0.34);
  for (const x of [-1.5, 1.5]) circle(at, x, -0.5, 0.3, 0.5, 0.16, 0.26, 0.95, AMBER);
  for (const r of [0.42, 0.72]) circle(at, 0, -2.2, r, 0.3, 0.2, 0.26, r > 0.5 ? 0.95 : 0.5);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, high = clasp / 2;
    for (const [r, z, t] of [[1, 0.5, 0.95], [0.78, 0.75, 0.55]]) at(Math.sin(a) * 1.15 * r, -2.6 - high * 0.72 + Math.cos(a) * high * 0.8 * r, z, 0.27, t);
  }

  /* the card: two rims, what is between them, and a matt face with its slot */
  const top = -clasp, bottom = -clasp - h, half = w / 2;
  edge(at, half, bottom, top, 0.5, 0.27, 0.3, 0.92);
  edge(at, half - 0.42, bottom + 0.42, top - 0.42, 0.5, 0.36, 0.26, 0.3);
  edge(at, half, bottom, top, -0.5, 0.4, 0.28, 0.42);
  for (const x of [-half, half]) for (let y = bottom; y <= top; y += 0.8) at(x, y, 0, 0.26, 0.3);
  const nx = Math.round((w - 1.4) / 0.55), ny = Math.round((h - 1.4) / 0.55);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = -half + 0.7 + (i / nx) * (w - 1.4), y = top - 0.7 - (j / ny) * (h - 1.4);
    if (Math.hypot(Math.max(0, Math.abs(x) - 2.3), y - top + 1.9) > 1.15) at(x, y, 0.42, 1.8, 0.5, MATT);
  }
  for (const [r, tone] of [[0.72, 0.8], [0.96, 0.34]]) {
    for (const s of [-1, 1]) { rule(at, -2.3, top - 1.9 + s * r, 2.3, top - 1.9 + s * r, 0.5, 0.24, 0.26, tone); for (let a = -80; a <= 80; a += 20) at(s * (2.3 + Math.cos((a / 180) * Math.PI) * r), top - 1.9 + Math.sin((a / 180) * Math.PI) * r, 0.5, 0.26, tone); }
  }
  cloud.solid([-half, bottom, -0.5], [half, top, 0.4], -300);

  /* the marks: a bright rim, a softer inside, and the rim once more behind, so they have a side when they sway */
  marks.forEach((mark, n) => {
    const on = dotted(mark, fine, font), s = WIDE / fine, hue = mark.hue ? calmed(mark.hue) : 0, read = (x: number, y: number) => (x < 0 || y < 0 || x >= fine || y >= fine ? 0 : on[y * fine + x]);
    for (let y = 0; y < fine; y++) for (let x = 0; x < fine; x++) {
      const v = read(x, y);
      if (v < 0.22) continue;
      const rim = Math.min(read(x - 1, y), read(x + 1, y), read(x, y - 1), read(x, y + 1)) < 0.4, px = (x + 0.5) * s - WIDE / 2, py = WIDE / 2 - (y + 0.5) * s, k = 0.35 + 0.65 * Math.min(1, v * 1.2);
      cloud.add(px, py, 0, s * 0.98, (rim ? 0.92 : 0.68) * k, KIND.logo, n, hue);
      if (rim) cloud.add(px, py, -1.1, s * 0.9, 0.34 * k, KIND.logo, n, hue);
    }
  });
  for (let i = 0; i < 1100; i++) cloud.add((rnd(i) - 0.5) * 230, (rnd(i, 2) - 0.5) * tall * 1.5, -70 + rnd(i, 3) * 90, 0.3 + rnd(i, 6) * 0.2, 0.08 + rnd(i, 4) ** 3 * 0.4, KIND.dust);

  return {
    pass: engine, shape, face: [-half + 0.75, top - HEAD, w - 1.5, h - HEAD - 0.75],
    scene: { key, cloud, w: need[0], h: need[1], target: [0, 0, 0], yaw: 0, pitch: 0, mode: 0, glow: 0.3, sway: 0.35, blur: 0.35, like: "pass", moves: engine }
  };
}
