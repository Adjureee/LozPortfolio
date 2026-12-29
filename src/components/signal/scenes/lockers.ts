import { AMBER, clamp, Cloud, fitted, KIND, mix, rnd, type Scene } from "../engine/cloud";
import { Bank, CARD, DOORS } from "../engine/bank";
import type { Box } from "./core";
import { circle, edge, pipe, rule, sign, type Dot } from "./parts";

/** One record of the CMS: what stands over its lockers, and the words behind each door, if there are any. */
export type Bay = { title: string; dates: string; doors: (string | null)[] };
export type Lockers = { scene: Scene; bank: Bank; /** Each door when it is shut. */ boxes: Box[] };

const W = 23, TALL = 45, FOOT = 3.4, DEEP = 17, POST = 13, HEAD = 9.5;
const TOP = FOOT + TALL;
/** The bank goes on to both sides with this many lockers that are nobody's. */
const MORE = 7;
/** A bay gets a second row when it has more doors than this. */
const ROW = 4;

/**
 * A record as a lit bay in a bank of lockers: a reader, and a door for each point. The records before and after it have their
 * plates to the left and right. Only one bay is open at a time, so more records do not take more lights.
 */
export function lockers(key: string, bays: Bay[], at: number, font: string, most: number, narrow: boolean): Lockers {
  const guess = (most < 100_000 ? 1.4 : 1) * (0.8 + bays[at].doors.length * 0.07);
  return fitted(most, (q) => build(key, bays, at, font, q, narrow), Math.max(1, guess));
}

function build(key: string, bays: Bay[], at: number, font: string, q: number, narrow: boolean): Lockers {
  const cloud = new Cloud(), boxes: Box[] = [], hinges: number[] = [], bay = bays[at];
  /** A light and its reflection in the wet floor. */
  const put = (x: number, y: number, z: number, cell: number, tone: number, kind = 0, id = -1, hue = 0) => {
    cloud.add(x, y, z, cell, tone, kind, id, hue);
    if (y < 30 && z > -2 && (kind === 0 || kind === KIND.door) && rnd(cloud.count, 9) < 0.4) cloud.add(x, -0.4 - y * 0.92, z, cell * 1.1, tone * 0.56 * (1 - y / 32), kind || KIND.water, id, hue);
  };
  const flat = (x: number, y: number, z: number, kind = 0, id = -1, dim = 1): Dot => (u, v, out, cell, tone, hue = 0) => put(x + u, y + v, z + out, cell, tone * dim, kind, id, hue);

  const rows = bay.doors.length > ROW ? 2 : 1, across = Math.max(1, Math.ceil(bay.doors.length / rows)), wide = POST + across * W, high = TALL / rows;
  /* doors open to the left, so the reader stands on the right, where nothing covers it */
  const x0 = -wide / 2, x1 = wide / 2, post = x1 - POST / 2;
  reader(cloud, flat(post, 0, 0), post, q);
  header(flat(0, TOP, 0.6), wide, bay, font, q);
  cloud.solid([x1 - POST, FOOT, -DEEP], [x1, TOP, -0.12], -1);
  cloud.solid([x0 - 0.4, TOP, -DEEP], [x1 + 0.4, TOP + HEAD, 0.5], -1);
  for (let i = 0; i < across * rows; i++) {
    const cx = x0 + (i % across) * W + W / 2, y = FOOT + (rows - 1 - Math.floor(i / across)) * high, own = i < bay.doors.length, unit = own && i < DOORS ? i : -1;
    shell(cloud, flat(cx, y, 0), cx, y, high, unit >= 0, q);
    if (!own) { blank(flat(cx, y, 0), high, i, q); continue; }
    const front = flat(cx, y, 0, unit >= 0 ? KIND.door : 0, unit);
    leaf(front, high, i + 1, bay.doors.length, font, q);
    if (unit >= 0) {
      lining(front, high, q);
      cloud.part([cx - W / 2 + 0.5, y + 0.4, -0.95], [cx + W / 2 - 0.5, y + high - 0.4, -0.1], KIND.door, unit);
      inside(cloud, flat(cx, y, 0, KIND.lit, unit), cx, y, high, unit, bay.doors[i] ?? String(i + 1), font, q);
    }
    boxes.push([[cx - W / 2 + 0.5, y + 0.4, -1], [cx + W / 2 - 0.5, y + high - 0.4, 0.4]]);
    hinges.push(cx - W / 2 + 0.6);
  }

  /* the rest of the bank, darker the further away it is */
  for (const side of [-1, 1]) {
    const next = bays[at + side];
    if (next) header(flat(side * (wide / 2 + 2 + W), TOP, 0.4, 0, -1, 0.62), W * 2, next, font, q * 1.2);
    for (let i = 0; i < MORE; i++) {
      const cx = side * (wide / 2 + 2 + (i + 0.5) * W), dim = 0.8 * 0.76 ** i, coarse = q * (1 + i * 0.13);
      blank(flat(cx, FOOT, 0, 0, -1, dim), TALL, side * 17 + i, coarse);
      if (!next || i > 1) edge(flat(cx, TOP, 0.2, 0, -1, dim), W / 2 - 0.3, 0.3, HEAD - 0.2, 0, 0.7 * coarse, 0.32 * q, 0.42);
      cloud.solid([cx - W / 2, 0, -DEEP], [cx + W / 2, TOP + HEAD, -0.1], -1);
    }
  }
  const end = x1 + 2 + MORE * W, fade = (x: number) => clamp(1 - Math.max(Math.abs(x) - x1, 0) / (MORE * W * 0.86), 0, 1) ** 1.8;
  room(cloud, put, end, fade, q);

  const bank = new Bank(hinges, post);
  return {
    bank, boxes,
    scene: { key, cloud, moves: bank, w: wide + (narrow ? 20 : 32), h: narrow ? 70 : 82, target: [narrow ? -4 : 0, narrow ? 28 : 28.5, 0], yaw: narrow ? -0.3 : -0.36, pitch: 0.1, mode: 1, glow: 0.5, sway: 0.9, blur: 0.3, front: 2, fog: 0.007, orbit: 0.42 }
  };
}

/** Brushed steel: fine rows, brighter under the lamps, with a sheen that runs up one side. */
function metal(dot: Dot, w: number, v0: number, v1: number, out: number, step: number, strength: number, seed: number) {
  for (let v = v0, row = 0; v < v1; v += step, row++) for (let u = -w + (row % 2) * step * 0.5; u < w; u += step) {
    const sheen = Math.exp(-(((u + w * 0.34) / (w * 0.42)) ** 2)), grain = rnd(row, seed) * 0.6 + rnd(u * 31 + v, seed) * 0.4;
    dot(u, v, out, step * 1.36, strength * (0.15 + 0.17 * ((v - v0) / (v1 - v0)) ** 1.5 + 0.13 * sheen + 0.08 * grain));
  }
}

/** The front of a door, with its number. */
function leaf(dot: Dot, h: number, n: number, of: number, font: string, q: number) {
  const w = W / 2 - 0.55, c = 0.3 * q, big = h > 30;
  edge(dot, w, 0.45, h - 0.45, 0, 0.34 * q, 0.34 * q, 0.86);
  edge(dot, w - 0.8, 1.25, h - 1.25, 0.05, 0.7 * q, 0.26 * q, 0.42);
  edge(dot, w - 2.1, big ? 13.2 : 2.6, h - (big ? 11.4 : 5.6), -0.05, 0.46 * q, 0.28 * q, 0.56);
  /* brushed steel, brighter where the lamps above reach it */
  metal(dot, w - 1.2, 1.8, h - 1.6, 0, 0.52 * q, 1, n);
  /* vents: a lit lip over a dark gap */
  for (const [from, rows] of big ? [[3.4, 6], [h - 9.6, 6]] : [[h - 4.8, 3]]) for (let k = 0; k < rows; k++) { rule(dot, -w + 2.6, from + k * 1.3, w - 2.6, from + k * 1.3, 0.35, 0.34 * q, c, 0.74); rule(dot, -w + 2.6, from + k * 1.3 - 0.42, w - 2.6, from + k * 1.3 - 0.42, 0, 0.6 * q, 0.24 * q, 0.24); }
  /* hinges on one side, a latch and a lamp on the other */
  for (const v of big ? [5, h / 2, h - 5] : [4, h - 4]) for (let k = -1.5; k <= 1.5; k += 0.32 * q) for (const [u, o] of [[-w - 0.15, 0.5], [-w + 0.35, 0.62]]) dot(u, v + k, o, c, 0.84);
  const mid = h * (big ? 0.46 : 0.4);
  edge((u, v, o, s, t, a) => dot(u + w - 2.4, v + mid, o, s, t, a), 0.95, -3, 3, 0.55, 0.32 * q, c, 0.92);
  for (const v of [-1.4, 0, 1.4]) rule(dot, w - 3.1, mid + v, w - 1.7, mid + v, 0.95, 0.28 * q, c, 0.98);
  circle(dot, w - 2.4, mid - 4.5, 0.55, 0.3, 0.3 * q, 0.26 * q, 0.8);
  dot(w - 2.4, mid + 4.6, 0.4, 0.62, 0.95, AMBER);
  sign(dot, String(n).padStart(of > 9 ? 2 : 1, "0"), font, -1.2, big ? h * 0.52 : h * 0.42, 9, big ? 11 : 8.4, 0.08, 6.2 / q ** 0.5, 1, 0.94);
}

/** The back of a door: ribs, bolts, two hooks and a mirror. */
function lining(dot: Dot, h: number, q: number) {
  const w = W / 2 - 0.55, z = -1.05, c = 0.3 * q;
  edge(dot, w, 0.45, h - 0.45, z, 0.36 * q, 0.34 * q, 0.8, 0.35);
  edge(dot, w - 1.4, 1.8, h - 1.8, z - 0.2, 0.44 * q, c, 0.6, 0.35);
  metal((u, v, o, s, t) => dot(u, v, o, s, t, 0.42), w - 1.6, 2.4, h - 2, z, 0.6 * q, 0.92, 7);
  for (const u of [-w + 4.4, w - 4.4]) for (const o of [-0.3, 0.3]) rule(dot, u + o, 2.4, u + o, h - 2.4, z - 0.45, 0.44 * q, c, 0.66, 0.35);
  if (h > 30) { edge((u, v, o, s, t, a) => dot(u, v + h * 0.62, o, s, t, a), 3.4, 0, 9.5, z - 0.3, 0.34 * q, c, 0.92); for (let k = 0; k < 5; k++) rule(dot, -2.6 + k * 0.5, h * 0.62 + 1 + k, -1 + k * 0.8, h * 0.62 + 4 + k, z - 0.3, 0.4 * q, 0.24 * q, 0.5); }
  for (const u of [-3, 3]) { rule(dot, u, h * 0.52, u, h * 0.52 - 1.8, z - 0.6, 0.24 * q, c, 0.95); dot(u, h * 0.52 - 1.9, z - 1.1, c, 1); dot(u, h * 0.52 - 1.5, z - 1.5, c, 1); }
}

/** The opening a door sits in, and the walls around it. */
function shell(cloud: Cloud, dot: Dot, cx: number, y: number, h: number, opens: boolean, q: number) {
  edge(dot, W / 2 - 0.1, 0.05, h - 0.05, -0.2, 0.52 * q, 0.3 * q, 0.44);
  if (!opens) { cloud.solid([cx - W / 2, y, -DEEP], [cx + W / 2, y + h, -0.1], -1); return; }
  cloud.solid([cx - W / 2, y, -DEEP - 1], [cx + W / 2, y + h, -DEEP - 0.1], -1);
  for (const s of [-1, 1]) cloud.solid([cx + (s * W) / 2 - 0.3, y, -DEEP], [cx + (s * W) / 2 + 0.3, y + h, -0.25], -1);
  cloud.solid([cx - W / 2, y - 0.1, -DEEP], [cx + W / 2, y + 0.2, -0.25], -1);
  cloud.solid([cx - W / 2, y + h - 0.2, -DEEP], [cx + W / 2, y + h + 0.1, -0.25], -1);
}

/** What the open door shows: a lamp, a shelf, a rail with hooks, and a plate with the name of the thing. It lights up as the door opens. */
function inside(cloud: Cloud, dot: Dot, cx: number, y: number, h: number, unit: number, words: string, font: string, q: number) {
  const w = W / 2 - 0.5, big = h > 30, shelf = big ? h - 9 : h, lamp = shelf - 0.8;
  const glow = (d: number) => 0.3 + 0.66 * Math.exp(-d * (big ? 0.055 : 0.1));
  for (let v = 0.6; v < h - 0.4; v += 0.62 * q) {
    const over = v > shelf, t = over ? 0.2 : glow(lamp - v);
    for (let u = -w + 0.3; u < w; u += 0.62 * q) dot(u, v, -DEEP, 0.7 * q, t * 0.62 * (0.82 + 0.3 * rnd(u * 13 + v, 3)) * (1 - 0.3 * (u / w) ** 4), 0.62);
    for (let d = 0.6; d < DEEP; d += 0.72 * q) for (const s of [-1, 1]) dot(s * w, v, -d, 0.62 * q, t * 0.7 * (1 - 0.35 * (d / DEEP)), 0.55);
  }
  /* corners, floor and ribs of the walls */
  for (const s of [-1, 1]) { rule(dot, s * w, 0.4, s * w, h - 0.4, -DEEP, 0.34 * q, 0.3 * q, 0.7, 0.4); for (let v = 4; v < h; v += big ? 8 : 6) for (let d = 0.4; d < DEEP; d += 0.36 * q) dot(s * w, v, -d, 0.28 * q, 0.62, 0.4); }
  for (let d = 0.6; d < DEEP; d += 0.6 * q) for (let u = -w + 0.2; u < w; u += 0.6 * q) dot(u, 0.35, -d, 0.6 * q, 0.5, 0.6);
  if (big) {
    for (let d = 0.8; d < DEEP; d += 0.42 * q) for (const u of [-w, w]) dot(u, shelf, -d, 0.32 * q, 0.9, 0.3);
    for (const o of [0, 0.5]) rule(dot, -w, shelf + o, w, shelf + o, -0.9, 0.3 * q, 0.34 * q, 0.96, 0.2);
    /* a rail with three hooks */
    for (const o of [0, 0.4]) rule(dot, -w, shelf - 4.4 + o, w, shelf - 4.4 + o, -DEEP + 3, 0.3 * q, 0.3 * q, 0.95, 0.2);
    for (const u of [-6.4, 0, 6.4]) { rule(dot, u, shelf - 4.4, u, shelf - 7, -DEEP + 3.4, 0.24 * q, 0.3 * q, 1); circle(dot, u + 0.5, shelf - 7, 0.55, -DEEP + 3.4, 0.24 * q, 0.28 * q, 0.95); }
  }
  /* the tube under the shelf */
  for (const [o, t] of [[0, 1], [0.4, 0.9], [-0.4, 0.8]]) rule(dot, -w + 1.6, lamp + o, w - 1.6, lamp + o, -4 + o, 0.24 * q, 0.42 * q, t, 0.42);
  /* the plate, hung a little forward so that it stands free of the wall */
  const at = big ? h * 0.42 : h * 0.42, tall = big ? 17.5 : h * 0.56, z = -7.2;
  cloud.solid([cx - w + 1.2, y + at - tall / 2, z - 0.7], [cx + w - 1.2, y + at + tall / 2, z - 0.15], -1);
  edge((u, v, o, s, t, a) => dot(u, v + at, o, s, t, a), w - 1.2, -tall / 2, tall / 2, z, 0.3 * q, 0.32 * q, 0.95);
  edge((u, v, o, s, t, a) => dot(u, v + at, o, s, t, a), w - 1.8, -tall / 2 + 0.6, tall / 2 - 0.6, z, 0.62 * q, 0.24 * q, 0.5);
  for (const a of [-1, 1]) for (const b of [-1, 1]) circle(dot, a * (w - 2.9), at + b * (tall / 2 - 1.7), 0.34, z + 0.2, 0.24 * q, 0.24 * q, 0.9);
  sign(dot, words, font, 0, at, (w - 2.4) * 2, tall - 4.2, z + 0.05, 7.4 / q ** 0.6, 4, 1);
  /* the plate itself, a little lighter towards the lamp */
  for (let v = -tall / 2 + 1; v < tall / 2 - 0.8; v += 0.62 * q) for (let u = -w + 2.2; u < w - 2; u += 0.62 * q) dot(u, v + at, z, 0.6 * q, 0.13 + 0.12 * (v / tall + 0.5));
  if (big) for (const u of [-5.4, 5.4]) for (let k = 0; k <= 1; k += 0.05 * q) dot(u, mix(at + tall / 2, shelf - 7.4, k), mix(z, -DEEP + 3.4, k), 0.26 * q, 0.8);
  /* light falls out over the floor */
  if (y < FOOT + 1) for (let d = 0.8; d < 30; d += 0.74 * q) for (let u = -w * (1 + d * 0.02); u < w * (1 + d * 0.02); u += 0.74 * q) {
    const t = 0.62 * Math.exp(-d * 0.085) * (1 - (Math.abs(u) / (w * (1 + d * 0.02))) ** 6) * (0.7 + 0.5 * rnd(u * 7 + d, 5));
    if (t > 0.05) cloud.add(cx + u + d * 0.12, 0.05, d, 0.4 * q, t, KIND.lit, unit, 0.75);
  }
}

/** A locker that is nobody's: shut and plain, a few kinds so that the bank is not wallpaper. */
function blank(dot: Dot, h: number, seed: number, q: number) {
  const w = W / 2 - 0.55, c = 0.3 * q, kind = Math.floor(rnd(seed, 3) * 3);
  edge(dot, w, 0.45, h - 0.45, 0, 0.5 * q, 0.32 * q, 0.6);
  edge(dot, w - 0.8, 1.25, h - 1.25, 0.05, 1 * q, 0.26 * q, 0.3);
  metal(dot, w - 1.2, 1.8, h - 1.6, 0, 0.78 * q, 0.86, seed);
  for (const from of kind === 1 ? [h - 9.6] : [3.4, h - 9.6]) for (let k = 0; k < 6; k++) rule(dot, -w + 2.6, from + k * 1.3, w - 2.6, from + k * 1.3, 0.35, 0.44 * q, c, 0.52);
  if (kind === 1) for (let v = 4; v < h - 13; v += 1.5 * Math.max(1, q)) for (let u = -w + 3.2; u < w - 5; u += 1.5 * Math.max(1, q)) dot(u, v, 0.05, 0.4 * q, 0.34);
  if (kind === 2) edge(dot, w - 2.4, 13.4, h - 11.6, 0.1, 0.5 * q, c, 0.44);
  edge((u, v, o, s, t, a) => dot(u + w - 2.4, v + h * 0.46, o, s, t, a), 0.95, -3, 3, 0.5, 0.42 * q, c, 0.62);
  for (const v of [5, h / 2, h - 5]) for (let k = -1.3; k <= 1.3; k += 0.4 * q) dot(-w - 0.1, v + k, 0.5, c, 0.6);
}

/** The plate over a bay: what it was and when, as the CMS says it. */
function header(dot: Dot, wide: number, bay: Bay, font: string, q: number) {
  const w = wide / 2 - 0.3;
  edge(dot, w, 0.35, HEAD - 0.2, 0, 0.36 * q, 0.34 * q, 0.86);
  edge(dot, w - 0.7, 1.05, HEAD - 0.9, 0.05, 0.8 * q, 0.24 * q, 0.36);
  for (let v = 1.4; v < HEAD - 1; v += 0.56 * q) for (let u = -w + 1; u < w - 0.8; u += 0.56 * q) dot(u, v, 0, 0.66 * q, 0.1 + 0.14 * (v / HEAD) ** 2);
  sign(dot, bay.title, font, 0, bay.dates ? 5.9 : HEAD / 2, w * 2 - 5, bay.dates ? 4.6 : 6, 0.1, 6.6 / q ** 0.5, 1, 1);
  if (bay.dates) sign(dot, bay.dates, font, 0, 2.5, w * 2 - 5, 2.6, 0.1, 8.4 / q ** 0.5, 1, 0.92);
  for (const s of [-1, 1]) for (const v of [2, HEAD - 1.9]) circle(dot, s * (w - 1.9), v, 0.36, 0.2, 0.26 * q, 0.24 * q, 0.8);
  /* a tube on top of the plate, its light falls on the wall */
  for (const o of [0, 0.35]) rule(dot, -w + 3, HEAD + 0.5 + o, w - 3, HEAD + 0.5 + o, 1.2, 0.3 * q, 0.42 * q, 0.96, 0.4);
}

/** The post beside the doors: a slot for the card, keys, a lamp, and its cable. The card itself waits in front of it. */
function reader(cloud: Cloud, dot: Dot, x: number, q: number) {
  const w = POST / 2 - 0.35, c = 0.28 * q, at = 24;
  edge(dot, w, FOOT + 0.4, TOP - 0.4, 0, 0.42 * q, 0.32 * q, 0.66);
  metal((u, v, o, s, t) => { if (Math.abs(v - at) > 8 || Math.abs(u) > 4.4) dot(u, v, o, s, t); }, w - 0.8, FOOT + 1.2, TOP - 1, 0, 0.56 * q, 0.9, 11);
  metal((u, v, o, s, t) => dot(u, v + at, o, s, t), 3.9, -7.2, 2.7, 1.6, 0.5 * q, 0.8, 12);
  const box: Dot = (u, v, o, s, t, a) => dot(u, v + at, o + 1.6, s, t, a);
  cloud.solid([x - 4.1, at - 7.4, -0.1], [x + 4.1, at + 7.4, 1.5], -1);
  edge(box, 4.2, -7.5, 7.5, 0, 0.3 * q, 0.32 * q, 0.94);
  edge(box, 4.2, -7.5, 7.5, -1.4, 0.5 * q, 0.28 * q, 0.5);
  edge(box, 3.3, 3, 6.6, 0.05, 0.36 * q, 0.26 * q, 0.7);
  for (let v = 3.6; v < 6.4; v += 0.42 * q) for (let u = -2.8; u < 2.9; u += 0.42 * q) box(u, v, 0.05, 0.28 * q, 0.3 + 0.2 * rnd(u * 9 + v, 4), 0.3);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) edge((u, v, o, s, t, a) => box(u - 2.1 + k * 2.1, v - 4 + r * 1.8, o, s, t, a), 0.66, -0.55, 0.55, 0.3, 0.3 * q, 0.24 * q, 0.72);
  for (const v of [1.3, 1.9]) rule(box, -3.4, v, 3.4, v, 0.2, 0.26 * q, c, 0.98);
  for (let u = -3; u <= 3; u += 0.7) box(u, -6.4, 0.25, 0.4, 0.9, AMBER);
  /* its cable goes up the post and into the tray */
  for (const o of [-0.5, 0, 0.5]) rule(dot, o, at + 7.6, o, TOP - 0.6, 0.6 - Math.abs(o) * 0.4, 0.32 * q, c, 0.8 - Math.abs(o) * 0.5);
  for (const v of [at + 11, at + 17]) edge((u, k, o, s, t, a) => dot(u, k + v, o, s, t, a), 1.2, -0.35, 0.35, 0.8, 0.3 * q, 0.26 * q, 0.86);
  const card: Dot = (u, v, o, s, t, a = 0) => cloud.add(u, at + 1.6 + v * 0.1, 2 + o, s, t, KIND.card, CARD, a);
  for (let d = 0; d < 6.4; d += 0.3 * q) for (let u = -2.9; u <= 2.9; u += 0.3 * q) {
    const rim = d < 0.3 || d > 6 || Math.abs(u) > 2.7, stripe = d > 1 && d < 2.1;
    card(u, rnd(u, d), d, 0.3 * q, rim ? 1 : stripe ? 0.3 : 0.72, 0);
  }
}

type Put = (x: number, y: number, z: number, cell: number, tone: number, kind?: number, id?: number, hue?: number) => void;

/** The room: a plinth, lamps and pipes over the bank, a bench, the wet floor, and dust in the light. */
function room(cloud: Cloud, put: Put, r: number, fade: (x: number) => number, q: number) {
  const l = -r;
  for (const [y, z, tone, step] of [[0.1, 0.8, 0.6, 0.5], [FOOT - 0.4, 0.8, 0.5, 0.5], [FOOT - 0.1, 0.1, 0.3, 0.8], [TOP + HEAD + 0.1, 0.2, 0.66, 0.5], [TOP + HEAD + 0.1, -DEEP, 0.36, 1]]) for (let x = l; x < r; x += step * q) put(x, y, z, 0.32 * q, tone * fade(x));
  cloud.solid([l, 0, -DEEP], [r, FOOT, 0.7], -1);
  /* the top of the bank */
  for (let z = -1; z > -DEEP; z -= 2.4 * q) for (let x = l; x < r; x += 1.3 * q) put(x, TOP + HEAD, z, 0.32 * q, 0.2 * fade(x));
  /* tubes that hang over it, and what they light */
  for (let x = Math.round(l / 46) * 46; x < r; x += 46) {
    const f = fade(x), y = 65, z = 13;
    if (f < 0.05) continue;
    pipe(cloud, [x - 15, y, z], [x + 15, y, z], 0.55, 0.34 * q, 0.44 * q, f, 0.25, 6);
    for (const [dy, dz] of [[1.4, -1.4], [1.4, 1.4], [2, 0]]) cloud.line([x - 16.4, y + dy, z + dz], [x + 16.4, y + dy, z + dz], 0.5 * q, 0.3 * q, 0.52 * f);
    for (const s of [-1, 1]) { cloud.line([x + s * 13, y + 2, z], [x + s * 13, 96, z], 0.7 * q, 0.28 * q, 0.42 * f); cloud.line([x + s * 16.4, y + 2, z], [x + s * 16.4, y - 0.8, z], 0.3 * q, 0.34 * q, 0.7 * f); }
    for (let i = 0; i < 520 / q; i++) { const t = rnd(i, x), k = rnd(i, x + 1) ** 1.4, wide = 15 + k * 14; cloud.add(x + (t - 0.5) * 2 * wide, y - 1 - k * 40, z + (rnd(i, x + 2) - 0.5) * (4 + k * 26), 0.34, 0.3 * (1 - k) * f, KIND.dust, -1, 0.25); }
  }
  /* pipes and a tray with cables along the wall behind */
  for (const [y, z, rad] of [[TOP + HEAD + 5.4, -13, 1.5], [TOP + HEAD + 9.6, -14, 1]]) for (let x = l; x < r; x += 26) { const f = fade(x + 13); if (f > 0.04) { pipe(cloud, [x, y, z], [x + 26, y, z], rad, 0.62 * q, 0.34 * q, 0.62 * f); for (let k = 0; k < 14; k++) cloud.add(x, y + Math.sin(k * 0.449) * (rad + 0.4), z + Math.cos(k * 0.449) * (rad + 0.4), 0.32 * q, 0.7 * f); } }
  for (let k = 0; k < 4; k++) for (let x = l; x < r; x += 0.7 * q) cloud.add(x, TOP + HEAD + 2.6 - Math.abs(Math.sin(x * 0.12 + k)) * (0.5 + k * 0.3), -6 - k * 0.8, 0.3 * q, 0.42 * fade(x), 0, -1, k === 1 ? 0.7 : 0);
  /* the wall */
  for (let x = Math.round(l / 23) * 23; x < r; x += 23) cloud.line([x, TOP + HEAD, -DEEP - 1], [x, 104, -DEEP - 1], 1.3 * q, 0.4, 0.26 * fade(x));
  for (let y = TOP + HEAD + 16; y < 104; y += 12) for (let x = l; x < r; x += 1.6 * q) cloud.add(x, y, -DEEP - 1, 0.4, 0.22 * fade(x));
  /* the floor: tiles, and light that lies on the water */
  for (let z = 6; z < 92; z += 11.5) for (let x = l; x < r; x += 1.5 * q) cloud.add(x, 0, z, 0.42, 0.3 * fade(x) * (1 - z / 110));
  for (let x = Math.round(l / 23) * 23; x < r; x += 11.5) for (let z = 1.6; z < 92; z += 1.5 * q) cloud.add(x, 0, z, 0.42, 0.26 * fade(x) * (1 - z / 110));
  for (let i = 0; i < 2600 / q; i++) { const x = mix(l, r, rnd(i)), z = 3 + rnd(i, 2) * 84; cloud.add(x, 0, z, 0.5, 0.5 * rnd(i, 3) ** 2 * fade(x), KIND.twinkle, -1, rnd(i, 4) > 0.8 ? 0.7 : 0); }
  /* a bench in front of the lockers that are nobody's */
  const bench = (x: number, z: number) => {
    for (let k = 0; k < 4; k++) for (const [y, d] of [[9.4, 0], [9.4, 1.5], [8.7, 0]]) for (let u = -17; u <= 17; u += 0.42 * q) put(x + u, y, z + k * 2 + d, 0.32 * q, (y > 9 ? 0.72 : 0.4) * fade(x));
    cloud.solid([x - 17, 8.7, z], [x + 17, 9.3, z + 7.5], -1);
    for (const u of [-13, 13]) for (const d of [0.6, 6.9]) { for (let y = 0.2; y < 8.8; y += 0.4 * q) for (const o of [-0.4, 0.4]) put(x + u + o, y, z + d, 0.3 * q, 0.6 * fade(x)); }
    for (const u of [-13, 13]) for (let d = 0.6; d < 7; d += 0.4 * q) put(x + u, 1.6, z + d, 0.3 * q, 0.5 * fade(x));
  };
  bench(r - MORE * W + 24, 15);
  for (let i = 0; i < 700 / q; i++) cloud.add((rnd(i) - 0.5) * 220, rnd(i, 2) * 84, -10 + rnd(i, 3) * 100, 0.3 + rnd(i, 6) * 0.24, 0.06 + rnd(i, 4) ** 3 * 0.42, KIND.dust);
}
