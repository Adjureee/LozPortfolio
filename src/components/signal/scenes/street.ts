import { AMBER, clamp, Cloud, fitted, KIND, mix, pack, rnd, type Scene, type Vec3 } from "../engine/cloud";
import { crisp, sample, stretch } from "../engine/photo";
import { BOARD, CAR, EDGE, GAP, KERB, placeOf, SCREEN, sideOf, STAND, Walk, WALKER } from "../engine/walk";
import { circle, edge, rule, sign, type Dot } from "./parts";

/** What hangs over the street: a photo when the CMS has one, else the title. */
export type Poster = { title: string; date: string; photo: ImageBitmap | null };
export type Street = {
  scene: Scene;
  walk: Walk;
  /** The size of each picture. Where it hangs is `placeOf`. */
  boards: { w: number; h: number; /** Whether its photo could be read. */ photo: boolean }[];
};

const FLOOR = 23;
/** Ids for things that are never pointed at. */
const ASIDE = 1500;

/** The achievements as screens over a wet street at night. */
export function street(key: string, posters: Poster[], font: string, most: number, narrow: boolean): Street {
  /* measured: this many lights at full detail, and half as many when it is twice as coarse */
  return fitted(most, (q) => build(key, posters, font, q, narrow), Math.max(1, ((112_000 + 70_000 * posters.length) / most) * 1.04));
}

/** Things right before the lens are drawn with thinner lines. */
const thin = (z: number) => clamp((70 - z) / 96, 0.32, 1);

type Put = (x: number, y: number, z: number, cell: number, tone: number, kind?: number, id?: number, hue?: number) => void;

function build(key: string, posters: Poster[], font: string, q: number, narrow: boolean): Street {
  const cloud = new Cloud(), walk = new Walk(posters.length), end = walk.end;
  /** A light, and what the wet road gives back of it. */
  const put: Put = (x, y, z, cell, tone, kind = 0, id = -1, hue = 0) => {
    cloud.add(x, y, z, cell, tone, kind, id, hue);
    if (!kind && y > 0.3 && y < 56 && tone > 0.45 && rnd(cloud.count, 9) < 0.22) cloud.add(x, -y, z, cell * 1.2, tone * 0.44 * (1 - y / 62), KIND.water, -1, hue);
  };

  /* the places the camera looks from: a house is drawn as fine as it is ever seen */
  const eyes = [62, ...posters.map((_, i) => placeOf(i).at[2] + STAND * 0.95)];
  houses(cloud, put, end, q, (z) => clamp(Math.min(...eyes.map((e) => e - z).filter((d) => d > 26), 260) / 78, 0.92, 2.6));
  road(cloud, end, q);
  lamps(cloud, put, posters.length, end, q);
  const boards = posters.map((p, i) => board(cloud, put, p, i, font, q));
  wires(cloud, end, q);
  skyline(cloud, end, q);
  /* what moves is small, and it is what the eye follows */
  car(cloud, Math.max(0.8, q * 0.62));
  walker(cloud, Math.max(0.66, q * 0.46));
  weather(cloud, end, q);
  return {
    walk, boards,
    scene: { key, cloud, moves: walk, walk: { view: () => walk.view(), dist: STAND }, w: BOARD + (narrow ? 5 : 9), h: 42, target: [0, 0, 0], yaw: 0, pitch: 0, mode: 1, glow: 0.55, sway: 0.7, blur: 0.14, front: 0, fog: 0.0024 }
  };
}

/** Both sides of the street, house by house. */
function houses(cloud: Cloud, put: Put, end: number, q: number, far: (z: number) => number) {
  for (const side of [-1, 1]) for (let z = 74, n = side > 0 ? 3 : 0; z > end; n++) {
    const wide = 25 + Math.floor(rnd(n, side + 4) * 3) * 6, floors = 2 + Math.floor(rnd(n, side + 7) * 2.6) + (z < end + 70 ? 1 : 0), back = rnd(n, side + 9) > 0.7 ? 3 : 0;
    house(cloud, put, side, z - wide / 2, wide - 0.6, floors, back, n * 2 + (side > 0 ? 1 : 0), q * far(z - wide / 2));
    z -= wide;
  }
}

function house(cloud: Cloud, put: Put, side: number, mid: number, wide: number, floors: number, back: number, n: number, q: number) {
  const face = EDGE + back, half = wide / 2, top = FLOOR + 2 + floors * FLOOR, c = 0.36 * q ** 0.6;
  /** On the front: u to the right as seen from the road, v up, out over the pavement. */
  const dot: Dot = (u, v, out, cell, tone, hue = 0) => put(side * (face - out), v, mid + u * side, cell, tone, 0, -1, hue);
  const box = (u0: number, v0: number, u1: number, v1: number, o0: number, o1: number) => {
    const x = [side * (face - o0), side * (face - o1)].sort((a, b) => a - b), z = [mid + u0 * side, mid + u1 * side].sort((a, b) => a - b);
    cloud.solid([x[0], v0, z[0]], [x[1], v1, z[1]], -1);
  };
  const cold = 0.8 + 0.4 * rnd(n, 21), columns = Math.max(2, Math.round(wide / 10.5)), gap = wide / columns, w = gap * 0.31, brick = rnd(n, 22) > 0.45;

  /* the edges of the house and the bands between its floors */
  for (const s of [-1, 1]) rule(dot, s * half, 0, s * half, top, 0, 0.62 * q, c, 0.42);
  for (const [o, v, t] of [[1.6, top, 0.66], [1.6, top - 1.2, 0.4], [0.8, top - 2.2, 0.32], [0, top + 3.4, 0.36]]) rule(dot, -half, v, half, v, o, 0.52 * q, c, t);
  box(-half, top - 1.2, half, top, 0, 1.5);

  for (let f = 0; f < floors; f++) {
    const y = FLOOR + 2 + f * FLOOR, sill = y + 6.4, head = y + 18;
    rule(dot, -half, y, half, y, 0.7, 0.56 * q, c, 0.46);
    rule(dot, -half, y - 0.9, half, y - 0.9, 0.7, 0.8 * q, c * 0.8, 0.3);
    box(-half, y - (f ? 5 : 2), half, sill, -14, 0);
    box(-half, head, half, y + FLOOR - (f === floors - 1 ? 0 : 5) + 0.01, -14, 0);
    wall(dot, -half + 0.6, half - 0.6, y + 0.8, y + FLOOR - 1.4, brick, n, q, (u, v) => v > sill - 0.8 && v < head + 0.8 && Math.abs(((u + half) % gap) - gap / 2) < w + 0.7, cold);
    for (let k = 0; k <= columns; k++) box(Math.max(-half, -half + (k - 0.5) * gap + w), sill, Math.min(half, -half + (k + 0.5) * gap - w), head, -14, 0);
    for (let k = 0; k < columns; k++) {
      const u = -half + (k + 0.5) * gap, seed = n * 97 + f * 13 + k, lit = rnd(seed, 31) > 0.34;
      window_((du, v, o, s, t, a) => dot(u + du, v, o, s, t, a), w, sill, head, lit, seed, -side, q);
      box(u - w, sill, u + w, head, -14, lit ? -11.5 : -1.4);
      const extra = rnd(seed, 32);
      if (extra > 0.8 && f > 0) balcony((du, v, o, s, t, a) => dot(u + du, v, o, s, t, a), Math.min(gap / 2 - 0.5, w + 2), y + 3.6, q, (u0, v0, u1, v1, o0, o1) => box(u + u0, v0, u + u1, v1, o0, o1));
      else if (extra < 0.2) cooler((du, v, o, s, t, a) => dot(u + du, v, o, s, t, a), y + 1.1, q, (u0, v0, u1, v1, o0, o1) => box(u + u0, v0, u + u1, v1, o0, o1));
    }
  }

  ground(dot, box, half, n, brick, -side, q);
  /* rain pipes down the front, with a bend at the foot */
  for (const u of rnd(n, 23) > 0.5 ? [half - 1.4] : [half - 1.4, -half + 1.6]) for (const [o, t] of [[0.6, 0.62], [1.1, 0.8]]) { rule(dot, u + (o - 1) * 0.5, 3, u + (o - 1) * 0.5, top - 2, o, 0.62 * q, c * 0.9, t); for (let v = 8; v < top; v += 11.5) rule(dot, u - 0.8, v, u + 0.8, v, o + 0.2, 0.3 * q, c * 0.8, 0.7); }
  if (n % 5 === 2 && floors > 3) stairs(dot, box, -half + 7.4, floors, q);
  roof(cloud, put, side, face, mid, half, top, n, q);
}

/** The wall between the windows: rows of brick or large plates, brighter low down where the lamps reach. */
function wall(dot: Dot, u0: number, u1: number, v0: number, v1: number, brick: boolean, n: number, q: number, hole: (u: number, v: number) => boolean, cold: number) {
  const row = (brick ? 1.25 : 1.6) * q, step = 1.75 * q;
  for (let v = v0, r = 0; v < v1; v += row, r++) for (let u = u0 + (brick && r % 2 ? step / 2 : 0); u < u1; u += step) {
    if (hole(u, v)) continue;
    const joint = !brick && (Math.round(v / row) % 5 === 0 || Math.round(u / step) % 6 === 0);
    dot(u, v, 0, 1.02 * q, cold * (0.13 + 0.27 * Math.exp(-((v - 26) ** 2) / 900) + 0.1 * rnd(u * 17 + v, n) + (joint ? 0.1 : 0)));
  }
}

/** A window: a frame, and behind it a lit room with its own depth, or dark glass. From the street only the far side wall of a room can be seen. */
function window_(dot: Dot, w: number, sill: number, head: number, lit: boolean, seed: number, far: number, q: number) {
  const c = 0.36 * q ** 0.6, tall = head - sill, warm = 0.5 + 0.45 * rnd(seed, 33), bar = rnd(seed, 34);
  edge(dot, w, sill, head, 0.15, 0.5 * q, c, lit ? 0.8 : 0.4, lit ? 0.6 : 0);
  rule(dot, -w - 0.7, sill - 0.4, w + 0.7, sill - 0.4, 1, 0.5 * q, c, 0.56);
  if (bar > 0.35) rule(dot, 0, sill, 0, head, -0.5, 0.5 * q, c * 0.8, lit ? 0.6 : 0.36);
  if (bar < 0.7) rule(dot, -w, sill + tall * 0.62, w, sill + tall * 0.62, -0.5, 0.5 * q, c * 0.8, lit ? 0.6 : 0.36);
  if (!lit) {
    /* cold light from the sky on the glass */
    for (let k = 0; k < 3; k++) rule(dot, -w + 0.6, sill + 1 + k * 1.6, w - 0.6, sill + 3.6 + k * 1.6 + w, -1.1, 0.8 * q, c * 0.8, 0.22 - k * 0.04);
    return;
  }
  const bright = 0.72 + 0.28 * rnd(seed, 35), blind = rnd(seed, 36) > 0.42;
  /* the room: back wall, far wall and ceiling */
  for (let v = sill + 0.4; v < head; v += 1.05 * q) {
    const t = bright * (0.5 + 0.5 * ((v - sill) / tall));
    for (let u = -w + 0.3; u < w; u += (blind ? 1.05 : 1.5) * q) dot(u, v, blind ? -0.9 : -11, 1.1 * q, t * (blind ? 0.62 + 0.24 * Math.sin(v * 5) : 0.72 + 0.2 * rnd(u * 9 + v, seed)), warm);
    if (!blind) for (let d = 1.6; d < 11; d += 1.15 * q) dot(far * w, v, -d, 1.05 * q, t * 0.86 * (1 - d * 0.03), warm);
  }
  if (blind) return;
  for (let d = 1.4; d < 9; d += 1.3 * q) for (let u = -w + 0.4; u < w; u += 1.3 * q) dot(u, head - 0.2, -d, 1 * q, bright * 0.86, warm);
  /* a lamp that hangs in it, and something on the wall */
  for (let k = 0; k < 6; k++) dot(Math.cos(k) * 0.7, head - 3.2, -5 + Math.sin(k) * 0.7, 0.62 * q, 1, 0.3);
  rule(dot, 0, head - 3, 0, head - 0.4, -5, 0.4 * q, 0.3 * q, 0.8);
  const shelf = rnd(seed, 37);
  if (shelf > 0.5) for (const v of [sill + 4, sill + 7]) { for (let d = 2; d < 10; d += 0.5 * q) dot(far * (w - 0.1), v, -d, c, 1, 0.2); for (let d = 2.4; d < 9.6; d += 0.8) if (rnd(d, seed) > 0.2) rule(dot, far * (w - 0.1), v, far * (w - 0.1), v + 0.8 + rnd(d, seed) * 1.3, -d, 0.42 * q, c, 0.24); }
  else edge((u, v, o, s, t, a) => dot(u - w * 0.2, v, o, s, t, a), w * 0.4, sill + 5.4, sill + 9, -10.4, 0.4 * q, c, 0.95, 0.15);
}

type Block = (u0: number, v0: number, u1: number, v1: number, o0: number, o1: number) => void;

function balcony(dot: Dot, w: number, y: number, q: number, box: Block) {
  const deep = 5.6, c = 0.34 * q ** 0.6;
  box(-w, y - 0.8, w, y, 0, deep);
  for (const v of [y, y - 0.8]) { rule(dot, -w, v, w, v, deep, 0.4 * q, c, 0.86); for (const s of [-1, 1]) for (let o = 0; o < deep; o += 0.42 * q) dot(s * w, v, o, c, 0.62); }
  for (const v of [y + 2.4, y + 5.2]) { rule(dot, -w, v, w, v, deep, 0.4 * q, c, v > y + 4 ? 0.95 : 0.55); for (const s of [-1, 1]) for (let o = 0; o < deep; o += 0.42 * q) dot(s * w, v, o, c, 0.66); }
  for (let u = -w; u <= w + 0.01; u += (w * 2) / 9) rule(dot, u, y, u, y + 5.2, deep, 0.5 * q, c * 0.8, 0.6);
  for (let k = 0; k < 5; k++) dot(w - 1 + Math.cos(k * 1.26) * 0.4, y + 9.6 + Math.sin(k * 1.26) * 0.4, 0.8, 0.5 * q, 0.95, AMBER);
}

/** The outside part of an air conditioner. */
function cooler(dot: Dot, y: number, q: number, box: Block) {
  const c = 0.32 * q ** 0.6;
  box(-2.7, y, 2.7, y + 4, 0, 2.5);
  edge(dot, 2.7, y, y + 4, 2.6, 0.38 * q, c, 0.76);
  edge(dot, 2.7, y, y + 4, 0.2, 0.7 * q, c * 0.8, 0.4);
  for (const r of [0.6, 1.2, 1.7]) circle(dot, -0.7, y + 2, r, 2.7, 0.42 * q, c * 0.8, r > 1.5 ? 0.8 : 0.5);
  for (let k = 0; k < 4; k++) rule(dot, 1.6, y + 0.8 + k * 0.8, 2.4, y + 0.8 + k * 0.8, 2.7, 0.3 * q, c * 0.8, 0.56);
  rule(dot, 2.7, y + 1, 3.6, y - 3.6, 0.5, 0.5 * q, c * 0.8, 0.5);
}

/** The ground floor: a shutter, a lit shop window or a door, some with an awning over it. */
function ground(dot: Dot, box: Block, half: number, n: number, brick: boolean, far: number, q: number) {
  const c = 0.36 * q ** 0.6, top = FLOOR + 2, parts = half > 15 ? 3 : 2, wide = (half * 2) / parts;
  box(-half, 17.6, half, top - 1.9, -14, 0);
  for (let k = 0; k <= parts; k++) box(Math.max(-half, -half + k * wide - 1), 0, Math.min(half, -half + k * wide + 1), 17.7, -14, 0);
  wall(dot, -half + 0.6, half - 0.6, 18, top - 1.2, brick, n, q, () => false, 1.1);
  for (let k = 0; k < parts; k++) {
    const mid = -half + (k + 0.5) * wide, w = wide / 2 - 1.2, seed = n * 41 + k, what = rnd(seed, 51), here: Dot = (u, v, o, s, t, a) => dot(mid + u, v, o, s, t, a);
    edge(here, w, 0.2, 17.4, 0.1, 0.5 * q, c, 0.66);
    if (what < 0.42) {
      /* a roller shutter */
      box(mid - w, 0, mid + w, 17.6, -14, -0.8);
      for (let v = 1; v < 16; v += Math.max(0.95, 0.8 * q)) { rule(here, -w + 0.4, v, w - 0.4, v, -0.4, 0.62 * q, 0.5 * q, 0.42 + 0.12 * rnd(v, seed)); }
      for (const o of [0.6, 1.4]) rule(here, -w, 16.4 + o * 0.4, w, 16.4 + o * 0.4, o, 0.5 * q, c, 0.76);
      rule(here, -1.6, 2.2, 1.6, 2.2, 0, 0.4 * q, c, 0.9);
    } else if (what < 0.78) {
      /* a lit shop window with shelves, deep enough to look into */
      const warm = 0.4 + 0.5 * rnd(seed, 52);
      box(mid - w, 0, mid + w, 17.6, -14, -12);
      box(mid - w, 0, mid + w, 3, -14, 0);
      for (let v = 3.2; v < 17; v += 1.05 * q) { const t = 0.48 + 0.44 * (v / 17); for (let u = -w + 0.4; u < w; u += 1.2 * q) here(u, v, -11.6, 1 * q, t * (0.7 + 0.25 * rnd(u * 5 + v, seed)), warm); for (let d = 0.8; d < 11.6; d += 1.1 * q) here(far * w, v, -d, 1 * q, t * 0.8, warm); }
      for (let d = 1; d < 11.6; d += 1.3 * q) for (let u = -w + 0.5; u < w; u += 1.3 * q) here(u, 17, -d, 1 * q, 0.86, warm);
      for (const v of [6.4, 9.8, 13.2]) { rule(here, -w + 0.6, v, w - 0.6, v, -9, 0.42 * q, c, 1, 0.2); for (let u = -w + 1; u < w - 1; u += 1.3) if (rnd(u * 7 + v, seed) > 0.25) edge((a, b, o, s, t, h) => here(u + a, v + b, o, s, t, h), 0.44, 0.2, 1.2 + rnd(u + v, seed) * 1.3, -8.8, 0.44 * q, c * 0.8, 0.8, 0.5); }
      for (const u of [-w / 3, w / 3]) rule(here, u, 3, u, 17, 0, 0.5 * q, c, 0.8);
      rule(here, -w, 3, w, 3, 0.4, 0.42 * q, c, 0.9);
      wall(here, -w + 0.4, w - 0.4, 0.8, 2.6, false, seed, q, () => false, 1.4);
      /* what it throws on the pavement */
      for (let d = 0.6; d < 15; d += 1 * q) for (let u = -w - d * 0.1; u < w + d * 0.1; u += 1.1 * q) here(u, 0.1, d, 0.7 * q, 0.5 * Math.exp(-d * 0.14) * (0.6 + 0.6 * rnd(u * 3 + d, seed)), warm + 0.2);
    } else {
      /* a front door with a lamp over it and two steps */
      box(mid - w, 0, mid + w, 17.6, -14, -1.6);
      edge(here, 3.4, 1.6, 15.4, -1.2, 0.42 * q, c, 0.8);
      for (const [a, b] of [[2.6, 7], [8.4, 14]]) edge(here, 2.4, a, b, -1.1, 0.5 * q, c * 0.8, 0.5);
      here(2.5, 7.8, -0.8, 0.7 * q, 1, AMBER);
      for (const [v, o] of [[0.8, 3], [1.6, 1.6]]) for (const x of [0, 0.5]) rule(here, -4.6, v - x, 4.6, v - x, o, 0.44 * q, c, 0.7);
      box(mid - 4.6, 0, mid + 4.6, 1.5, 0, 1.6);
      for (let a = 0; a < 6.3; a += 0.5) here(Math.cos(a) * 0.8, 16.6 + Math.sin(a) * 0.5, 1.6, 0.6 * q, 1, 0.7);
      for (let i = 0; i < 60 / q; i++) { const d = rnd(i, seed); here((rnd(i, seed + 1) - 0.5) * (2 + d * 7), 16 - d * 13, 1 + rnd(i, seed + 2) * 2, 0.5 * q, 0.36 * (1 - d), 0.8); }
      wall(here, -w + 0.4, -3.8, 0.8, 17, brick, seed, q, () => false, 1.1);
      wall(here, 3.8, w - 0.4, 0.8, 17, brick, seed, q, () => false, 1.1);
    }
    if (rnd(seed, 53) > 0.55 && what < 0.78) {
      /* an awning: cloth in stripes over a steel frame */
      const deep = 8;
      for (let d = 0; d <= deep; d += 0.72 * q) for (let u = -w - 0.6; u <= w + 0.6; u += 0.78 * q) here(u, 19.6 - d * 0.42, d, 0.8 * q, (Math.floor((u + 40) / 1.9) % 2 ? 0.52 : 0.24) * (1 - d * 0.02));
      for (const v of [16.2, 15.2]) rule(here, -w - 0.6, v, w + 0.6, v, deep, 0.42 * q, c, v > 16 ? 0.95 : 0.6);
      for (const s of [-1, 1]) for (let d = 0; d <= deep; d += 0.4 * q) here(s * (w + 0.6), 19.6 - d * 0.42, d, c, 0.85);
    }
  }
}

/** Fire stairs: a landing on every floor and a flight between them. */
function stairs(dot: Dot, box: Block, u: number, floors: number, q: number) {
  const w = 6, deep = 6.4, c = 0.34 * q ** 0.6;
  for (let f = 0; f < floors; f++) {
    const y = FLOOR + 4 + f * FLOOR;
    box(u - w, y - 0.5, u + w, y, 0.4, deep);
    for (const v of [y, y - 0.5]) rule(dot, u - w, v, u + w, v, deep, 0.4 * q, c, 0.9);
    for (const s of [-1, 1]) for (let o = 0.4; o < deep; o += 0.44 * q) dot(u + s * w, y, o, c, 0.7);
    for (const v of [y + 2.6, y + 5]) { rule(dot, u - w, v, u + w, v, deep, 0.44 * q, c, 0.8); for (const s of [-1, 1]) for (let o = 0.4; o < deep; o += 0.44 * q) dot(u + s * w, v, o, c, 0.6); }
    for (let k = 0; k <= 8; k++) rule(dot, u - w + (k * w) / 4, y, u - w + (k * w) / 4, y + 5, deep, 0.56 * q, c * 0.8, 0.6);
    if (f === floors - 1) continue;
    /* the flight, its steps and its rail */
    const s = f % 2 ? 1 : -1;
    for (let k = 0; k <= 14; k++) { const t = k / 14; rule(dot, u - s * w * 0.8 + s * w * 1.6 * t, y + FLOOR * t, u - s * w * 0.8 + s * w * 1.6 * t + 0.9, y + FLOOR * t, deep - 1.6, 0.36 * q, c, 0.78); for (const o of [deep - 0.4, deep - 2.8]) dot(u - s * w * 0.8 + s * w * 1.6 * t, y + FLOOR * t, o, c, 0.8); }
    for (const [o, v] of [[deep - 0.4, 0], [deep - 0.4, 4.4]]) rule(dot, u - s * w * 0.8, y + v, u + s * w * 0.8, y + FLOOR + v, o, 0.44 * q, c, v ? 0.7 : 0.92);
  }
}

/** Tanks, vents and aerials on top. */
function roof(cloud: Cloud, put: Put, side: number, face: number, mid: number, half: number, top: number, n: number, q: number) {
  const x = side * (face + 9), z = mid + (rnd(n, 61) - 0.5) * half, c = 0.38 * q ** 0.6, what = rnd(n, 62);
  if (what > 0.5) {
    for (let v = top + 5; v < top + 15; v += 1.2 * q) for (let a = 0; a < 6.28; a += 0.22 * q) cloud.add(x + Math.cos(a) * 5, v, z + Math.sin(a) * 5, 0.6 * q, 0.2 + 0.4 * Math.max(0, -side * Math.cos(a)));
    for (const v of [top + 5, top + 10, top + 15]) for (let a = 0; a < 6.28; a += 0.1 * q) cloud.add(x + Math.cos(a) * 5.1, v, z + Math.sin(a) * 5.1, c, 0.62);
    for (const a of [0.8, 2.4, 3.9, 5.5]) cloud.line([x + Math.cos(a) * 4, top, z + Math.sin(a) * 4], [x + Math.cos(a) * 4, top + 5, z + Math.sin(a) * 4], 0.5 * q, c, 0.6);
    cloud.solid([x - 3.4, top + 5, z - 3.4], [x + 3.4, top + 15, z + 3.4], -1);
  }
  if (what < 0.7) {
    const px = side * (face + 2), pz = mid - half * 0.5, high = 16 + rnd(n, 63) * 12;
    cloud.line([px, top, pz], [px, top + high, pz], 0.5 * q, c, 0.62);
    for (let k = 0; k < 5; k++) cloud.line([px, top + high - 1 - k * 1.8, pz - 3 + k * 0.4], [px, top + high - 1 - k * 1.8, pz + 3 - k * 0.4], 0.5 * q, c * 0.9, 0.56);
    put(px, top + high + 0.6, pz, 0.9, 0.9, KIND.twinkle, -1, AMBER);
  }
}

/** The road: wet asphalt, kerbs, lines, drains, and what falls on it. */
function road(cloud: Cloud, end: number, q: number) {
  const from = 86, long = from - end;
  for (const s of [-1, 1]) {
    for (const [x, y, t] of [[KERB, 1.3, 0.8], [KERB, 0.1, 0.42], [KERB + 1.3, 1.3, 0.34]]) for (let z = from; z > end; z -= 0.8 * q * thin(z)) cloud.add(s * x, y, z, 0.36 * q ** 0.6 * thin(z), t * (0.8 + 0.3 * rnd(z, x)));
    /* paving stones */
    for (let x = KERB + 4; x < EDGE; x += 4) for (let z = from; z > end; z -= 1.8 * q * thin(z)) cloud.add(s * x, 1.3, z, 0.6 * q * thin(z), 0.26);
    for (let z = from; z > end; z -= 4) for (let x = KERB + 1.6; x < EDGE; x += 1.7 * q) cloud.add(s * x, 1.3, z, 0.6 * q * thin(z), 0.3);
    /* the line along the gutter, and a drain now and then */
    for (let z = from; z > end; z -= 1.1 * q * thin(z)) cloud.add(s * (KERB - 2.6), 0, z, 0.5 * q * thin(z), 0.5);
    for (let z = 40; z > end; z -= 58) for (let k = 0; k < 7; k++) cloud.line([s * (KERB - 0.6), 0.02, z + k * 0.9], [s * (KERB - 2.2), 0.02, z + k * 0.9], 0.3 * q, 0.34 * q, 0.7);
    cloud.solid([s > 0 ? KERB : -EDGE, -0.1, end], [s > 0 ? EDGE : -KERB, 0.9, from], -1);
  }
  for (let z = from; z > end; z -= 14) for (const x of [-0.8, 0.8]) for (let d = 0; d < 9; d += 0.62 * q * thin(z)) for (const o of [-0.16, 0.16]) cloud.add(x + o, 0, z - d, 0.36 * q ** 0.6 * thin(z), 0.62);
  /* a crossing under the first board */
  for (let k = -5; k <= 5; k++) for (let z = 0; z < 11; z += 0.8 * q) for (let x = -1.3; x <= 1.3; x += 0.65 * q) cloud.add(k * 4.1 + x, 0, -30 - z, 0.62 * q, 0.34 + 0.26 * rnd(x * 9 + z, k));
  for (const [x, z] of [[-9, -6], [11, -74], [-6, -120], [9, -196]]) if (z > end) for (const r of [1, 2.1, 3]) for (let a = 0; a < 6.28; a += (0.42 / r) * q) cloud.add(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.36 * q, 0.62);
  /* asphalt: grain that glistens, thicker along the wheel tracks */
  for (let i = 0; i < (long * 26) / q; i++) {
    const track = rnd(i, 5) > 0.45, lane = [-16, -8, 8, 16][Math.floor(rnd(i, 6) * 4)], x = track ? lane + (rnd(i, 7) - 0.5) * 3 : (rnd(i, 7) - 0.5) * KERB * 2;
    const z = from - rnd(i, 8) * long;
    cloud.add(x, 0, z, 0.5 * thin(z), 0.12 + 0.6 * rnd(i, 3) ** 3, rnd(i, 4) > 0.7 ? KIND.twinkle : 0, -1, rnd(i, 2) > 0.76 ? 0.8 : 0);
  }
  /* drops in the puddles */
  for (let n = 0; n < Math.min(260, long * 0.42); n++) {
    const x = (rnd(n, 71) - 0.5) * 42, z = from - 20 - rnd(n, 72) * (long - 40);
    for (let k = 0; k < 18 / Math.sqrt(q); k++) cloud.add(x, 0.03, z, 0.34, 0.8, KIND.ripple, ASIDE + n);
  }
}

/** Street lamps, the haze under them, and their light on the wet road. */
function lamps(cloud: Cloud, put: Put, boards: number, end: number, q: number) {
  const last = -46 - (boards - 1) * GAP, all: [z: number, side: number][] = [[last - 54, 1], [last - 60, -1], [last - 98, 1]];
  for (let i = 0; i < boards; i++) all.push([placeOf(i).at[2] + 38, -sideOf(i)], [placeOf(i).at[2] - 13, sideOf(i)]);
  all.filter(([z]) => z > end + 6).forEach(([z, s], n) => {
    const x = s * (KERB + 2.4), top = 41, reach = 11, head: Vec3 = [x - s * reach, top + 0.4, z], c = 0.36 * q ** 0.6 * thin(z);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; cloud.line([x + Math.cos(a) * 0.62, 1.3, z + Math.sin(a) * 0.62], [x + Math.cos(a) * 0.42, top, z + Math.sin(a) * 0.42], 0.72 * q, c, 0.3 + 0.4 * Math.max(0, Math.cos(a) * -s)); }
    for (const [y, r] of [[1.5, 1.4], [4.6, 1.1], [5, 0.9], [22, 0.8]]) for (let a = 0; a < 6.28; a += 0.4 * q) cloud.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, c, 0.62);
    cloud.solid([x - 0.5, 1.3, z - 0.5], [x + 0.5, top, z + 0.5], -1);
    /* the arm bends over the road */
    for (let t = 0; t <= 1; t += 0.035 * q) for (const o of [-0.25, 0.25]) cloud.add(x - s * reach * t, top + Math.sin(t * Math.PI * 0.5) * 2.6 + o, z, c, 0.66);
    for (let u = -3.2; u <= 3.2; u += 0.42 * q) for (const [y, w] of [[1.2, 0.7], [0.5, 1.2]]) for (const o of [-w, w]) cloud.add(head[0] + u, head[1] + y, z + o, c, 0.7);
    for (let u = -2.7; u <= 2.7; u += 0.5 * q) for (const o of [-0.7, 0, 0.7]) put(head[0] + u, head[1], z + o, 0.6 * q ** 0.6 * thin(z), 1, 0, -1, 0.5);
    /* rain and haze in its light */
    for (let i = 0; i < 520 / q; i++) {
      const d = rnd(i, n + 81) ** 1.3, r = (2.4 + d * 13) * Math.sqrt(rnd(i, n + 82)), a = rnd(i, n + 83) * 6.283;
      cloud.add(head[0] + Math.cos(a) * r, head[1] - d * 40, z + Math.sin(a) * r, 0.4, 0.46 * (1 - d) ** 1.4 * (1 - r / 18), KIND.dust, -1, 0.7);
    }
    /* the pool of light, and the long streak that a wet road makes of it */
    for (let i = 0; i < 700 / q; i++) { const r = 15 * Math.sqrt(rnd(i, n + 84)), a = rnd(i, n + 85) * 6.283; cloud.add(head[0] + Math.cos(a) * r, 0, z + Math.sin(a) * r * 1.2, 0.56, 0.56 * (1 - r / 15.5) * (0.5 + 0.7 * rnd(i, n + 86)), KIND.twinkle, -1, 0.75); }
    for (let i = 0; i < 260 / q; i++) { const d = rnd(i, n + 87); cloud.add(head[0] + (rnd(i, n + 88) - 0.5) * (1.6 + d * 2), -top * (0.55 + 0.75 * d), z, 0.66, 0.7 * (1 - Math.abs(d - 0.5)), KIND.water, -1, 0.62); }
  });
}

/** A screen over the street: the photo or the words, its frame, its lamps, a walkway, and the steel that carries it. */
function board(cloud: Cloud, put: Put, { title, date, photo }: Poster, i: number, font: string, q: number): Street["boards"][number] {
  const { at: [cx, cy, cz], turn } = placeOf(i), side = sideOf(i), s = Math.sin(turn), c = Math.cos(turn);
  const w = BOARD, h = photo ? clamp((BOARD * photo.height) / photo.width, 22, 30) : 25, a = w / 2, b = h / 2, cell = 0.4 * q ** 0.7, step = 0.42 * q ** 0.8;
  const dot: Dot = (u, v, out, size, tone, hue = 0) => put(cx + u * c + out * s, cy + v, cz + out * c - u * s, size, tone, 0, -1, hue);
  /** The part that lights up when the board is pointed at. */
  const rim: Dot = (u, v, out, size, tone) => cloud.add(cx + u * c + out * s, cy + v, cz + out * c - u * s, size, tone, 0, SCREEN + i);
  /** A box in the directions of the board. */
  const box = (u0: number, v0: number, u1: number, v1: number, o0: number, o1: number) => { const x = cx * c - cz * s, z = cz * c + cx * s; cloud.slab([x + u0, cy + v0, z + o0], [x + u1, cy + v1, z + o1], turn); };

  const n = Math.round(Math.max(56, 152 / q ** 0.5)), d = w / n, m = Math.round(h / d);
  if (photo) {
    const { tone, rgb } = sample(photo, n, m), even = stretch(tone), sharp = crisp(even, n, m, 3, 0.65), mean = even.reduce((x, y) => x + y, 0) / even.length;
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const k = y * n + x, t = clamp((0.09 + sharp[k]) * (1.24 - mean * 0.34), 0.06, 1), most = Math.max(rgb[k * 3], rgb[k * 3 + 1], rgb[k * 3 + 2], 0.12);
      const hue = pack([0, 1, 2].map((j) => mix([0.9, 0.9, 0.93][j], rgb[k * 3 + j] / most, 0.55)) as [number, number, number]);
      cloud.add(cx + ((x + 0.5) * d - a) * c, cy + b - (y + 0.5) * d, cz - ((x + 0.5) * d - a) * s, (d * 0.86) / Math.sqrt(Math.max(t, 0.16)), t, 0, -1, hue);
      if ((x + y * 2) % 6 === 0) cloud.add(cx + ((x + 0.5) * d - a) * c, -8 - (h - (y + 0.5) * d) * 1.1, cz - ((x + 0.5) * d - a) * s, d * 2.4, t * 0.5, KIND.water, -1, hue);
    }
  } else {
    sign(dot, title, font, 0, date ? 2 : 0, w - 5, h - (date ? 9 : 4), 0.05, 3.4 / q ** 0.4, 4, 0.95);
    for (let v = -b + 1; v < b; v += 0.8 * q ** 0.7) for (let u = -a + 1; u < a; u += 0.8 * q ** 0.7) dot(u, v, 0, 0.8 * q ** 0.7, 0.14 + 0.06 * rnd(u * 7 + v, i));
  }
  box(-a - 0.9, -b - 0.9, a + 0.9, b + 0.9, -3, -0.12);

  /* the frame, in depth, with a bolt in each corner */
  edge(rim, a + 0.7, -b - 0.7, b + 0.7, 0.5, step, cell, 0.96);
  for (const [o, g, t] of [[0.5, 1.3, 0.72], [-1.4, 1.3, 0.5], [-3, 1.3, 0.42]]) edge((u, v, oo, z, tt, hue) => dot(u, v, oo, z, tt, hue), a + g, -b - g, b + g, o, step * (o < 0 ? 1.5 : 1), cell, t);
  for (const x of [-1, 1]) for (const y of [-1, 1]) circle(rim, x * (a + 1), y * (b + 1), 0.34, 0.7, 0.3, 0.3, 1);

  /* its name and date on a strip under it */
  const strip = -b - 4.8;
  box(-a, strip - 2.2, a, strip + 2.2, -1.6, -0.1);
  edge((u, v, o, z, t, hue) => dot(u, v + strip, o, z, t, hue), a, -2.4, 2.4, 0.2, step, cell * 0.9, 0.6);
  const fine = 7 / q ** 0.5;
  if (photo) sign(dot, title, font, date ? -6.5 : 0, strip, date ? w - 15 : w - 3, 4, 0.3, fine, 2, 1);
  if (date) sign(dot, date, font, photo ? a - 6.6 : 0, strip, photo ? 11.5 : w - 3, 2.6, 0.3, fine, 1, 0.9, 0.5);

  /* a walkway under the strip, and four lamps on arms over the top */
  for (const [v, o, t] of [[strip - 3.2, 4.4, 0.74], [strip - 3.2, 0.4, 0.4]]) rule(dot, -a, v, a, v, o, step, cell, t);
  for (let u = -a; u <= a; u += 3.3) for (let o = 0.4; o < 4.4; o += 0.5) dot(u, strip - 3.2, o, cell * 0.8, 0.42);
  for (const u of [-a * 0.75, -a * 0.25, a * 0.25, a * 0.75]) {
    for (let t = 0; t <= 1; t += 0.06) dot(u, b + 1.4 + Math.sin(t * Math.PI * 0.6) * 3, t * 6, cell, 0.8);
    for (let k = -1.4; k <= 1.4; k += 0.36) { dot(u + k, b + 3.9, 6.4, 0.5, 1, 0.35); dot(u + k, b + 4.6, 6, cell, 0.7); }
    for (let k = 0; k < 70 / q; k++) { const t = rnd(k, i + 91); cloud.add(...world(u + (rnd(k, i + 92) - 0.5) * (2 + t * 13), b + 3.6 - t * 12, 6 - t * 5.4), 0.34, 0.34 * (1 - t), KIND.dust, -1, 0.4); }
  }
  function world(u: number, v: number, out: number): Vec3 { return [cx + u * c + out * s, cy + v, cz + out * c - u * s]; }

  /* what carries it: two lattice posts behind it, and beams to the wall */
  for (const u of [-a * 0.62, a * 0.62]) {
    const q0 = 0.95 * q;
    for (const [x, o] of [[-1.3, -5], [1.3, -5], [-1.3, -7.6], [1.3, -7.6]]) cloud.line(world(u + x, -cy + 0.2, o), world(u + x, b + 1, o), q0, 0.42 * q, 0.56);
    for (let v = -cy, k = 0; v < b - 3; v += 3.6, k++) { cloud.line(world(u + (k % 2 ? -1.3 : 1.3), v, -5), world(u + (k % 2 ? 1.3 : -1.3), v + 3.6, -5), q0, 0.34 * q, 0.42); cloud.line(world(u - 1.3, v, -5), world(u + 1.3, v, -5), q0, 0.34 * q, 0.42); }
    for (const v of [-b * 0.6, b * 0.6]) cloud.line(world(u, v, -3), world(u, v, -5), 0.5, 0.42 * q, 0.7);
  }
  for (const v of [-b * 0.7, b * 0.5]) for (const o of [-0.6, 0.6]) cloud.line(world(side * a, v + o, -4), [side * (EDGE + 1), cy + v + o + 3, cz + 5], 0.6 * q, 0.42 * q, 0.7);
  return { w, h, photo: photo !== null };
}

/** Cables from roof to roof, and from lamp to wall. */
function wires(cloud: Cloud, end: number, q: number) {
  for (let z = 20, n = 0; z > end + 30; z -= 21, n++) {
    const y0 = 58 + rnd(n, 3) * 30, y1 = 58 + rnd(n, 4) * 30, sag = 5 + rnd(n, 5) * 8, z1 = z - 10 + rnd(n, 6) * 20;
    for (let k = 0; k < 1 + (n % 3); k++) for (let t = 0; t <= 1; t += 0.0078 * q) cloud.add(mix(-EDGE, EDGE, t), mix(y0, y1, t) - Math.sin(t * Math.PI) * (sag + k * 0.8) - k * 0.7, mix(z, z1, t), 0.36 * q, 0.42);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let z = 74; z > end; z -= 1.05 * q) cloud.add(s * (EDGE - 1.4 - k * 0.5), 26.4 + k * 0.7 - Math.abs(Math.sin(z * 0.075 + k)) * 1.4, z, 0.34 * q, 0.5);
}

/** The town beyond the end of the street, in the haze. */
function skyline(cloud: Cloud, end: number, q: number) {
  const blocks: [x: number, z: number, w: number, h: number][] = [[0, -34, 30, 74], [-30, -26, 24, 96], [27, -30, 26, 118], [9, -74, 20, 168], [-19, -84, 30, 134], [40, -86, 26, 146], [-52, -78, 26, 152], [62, -60, 26, 104]];
  blocks.forEach(([x, dz, w, h], i) => {
    const z = end + dz, dim = 1 - i * 0.05;
    cloud.solid([x - w / 2, 0, z - 20], [x + w / 2, h, z - 0.1], -1);
    for (const s of [-1, 1]) cloud.line([x + (s * w) / 2, 0, z], [x + (s * w) / 2, h, z], 1.1 * q, 0.86, 0.6 * dim);
    for (const v of [h, h - 2.4]) cloud.line([x - w / 2, v, z], [x + w / 2, v, z], 1.1 * q, 0.86, (v === h ? 0.8 : 0.4) * dim);
    for (let v = 8; v < h - 5; v += 3.6) for (let u = -w / 2 + 2; u < w / 2 - 1; u += 2.4) {
      const lit = rnd(u * 13 + v, i + 40);
      cloud.add(x + u, v, z, 1, lit > 0.8 ? 0.9 : 0.24 * dim, lit > 0.93 ? KIND.twinkle : 0, -1, lit > 0.8 ? 0.85 : 0);
    }
    if (h > 120) { cloud.line([x, h, z], [x, h + 26, z], 0.9 * q, 0.7, 0.6 * dim); cloud.add(x, h + 27, z, 1.5, 0.95, KIND.twinkle, -1, AMBER); }
  });
}

/** A car seen from all sides. It drives towards the viewer, so its front looks along z. */
function car(cloud: Cloud, q: number) {
  const c = 0.36 * q ** 0.7, step = 0.5 * q ** 0.8, L = 18, W = 7.2;
  /** The mirror image in the road goes with it. */
  const put = (x: number, y: number, z: number, cell: number, tone: number, hue = 0) => { cloud.add(x, y, z, cell, tone, KIND.mover, CAR, hue); if (y > 0.4 && rnd(cloud.count, 8) < 0.36) cloud.add(x, -y, z, cell * 1.2, tone * 0.42, KIND.mover, CAR, hue); };
  /* the outline from the side, from the front bumper over the roof to the tail; and how wide the body is there */
  const line: [z: number, y: number, w: number][] = [[L, 2.2, 0.92], [L + 0.3, 4.4, 0.95], [L - 1.2, 5.8, 0.98], [8.4, 6.9, 1], [2.6, 11, 0.8], [-7.4, 11.2, 0.8], [-13.4, 7.4, 0.96], [-L + 0.4, 7, 0.96], [-L, 4.4, 0.95], [-L + 0.3, 2.2, 0.92]];
  for (let i = 0; i < line.length - 1; i++) {
    const [z0, y0, w0] = line[i], [z1, y1, w1] = line[i + 1], n = Math.max(1, Math.round(Math.hypot(z1 - z0, y1 - y0) / step)), glass = i === 3 || i === 5;
    for (let k = 0; k <= n; k++) {
      const t = k / n, z = mix(z0, z1, t), y = mix(y0, y1, t), w = W * mix(w0, w1, t);
      for (const s of [-1, 1]) put(s * w, y, z, c * 1.15, 0.86);
      for (let x = -w + 0.5; x < w; x += step * 1.5) put(x, y, z, c * (glass ? 1 : 1.3), glass ? 0.16 : 0.3 + 0.3 * Math.exp(-((x / w + 0.2) ** 2) * 6));
      if (k === 0) for (let x = -w; x < w; x += step * 0.8) put(x, y, z, c, 0.78);
    }
  }
  for (const s of [-1, 1]) {
    /* the flanks: a crease, the sill, door lines and handles */
    for (const [y, t] of [[6.9, 0.8], [5.4, 0.5], [2.2, 0.66]]) for (let z = -L + 0.6; z < L - 0.6; z += step) if (y > 3 || Math.abs(Math.abs(z) - 11.4) > 3.4) put(s * W, y, z, c, t);
    for (const z of [7.4, -1.2, -9.4]) for (let y = 2.4; y < 6.9; y += step) put(s * W, y, z, c * 0.9, 0.44);
    for (let y = 3; y < 6.7; y += step * 1.5) for (let z = -L + 1; z < L - 1; z += step * 1.5) if (Math.hypot(Math.abs(z) - 11.4, y - 2.6) > 3.5) put(s * W, y, z, c * 1.3, 0.2 + 0.14 * rnd(z, y));
    for (const z of [0.4, -7.8]) for (let k = 0; k < 1.6; k += 0.3) put(s * (W + 0.1), 6.2, z + k, c, 0.95);
    /* the windows: posts, and a hint of what is behind the glass */
    for (const [z, y] of [[-2.2, 11], [2.2, 10.9]]) for (let t = 0; t <= 1; t += 0.1) put(s * W * mix(1, 0.8, t), mix(6.9, y, t), z, c, 0.6);
    /* wheels: tyre, rim and spokes */
    for (const z of [11.4, -11.4]) {
      for (const [r, t] of [[2.8, 0.7], [2.3, 0.3], [1.7, 0.9], [0.5, 0.9]]) for (let a = 0; a < 6.28; a += (step * 0.7) / r) put(s * (W + 0.1), 2.8 + Math.sin(a) * r, z + Math.cos(a) * r, c * 0.9, t);
      for (let k = 0; k < 5; k++) for (let r = 0.5; r < 1.7; r += 0.3) put(s * (W + 0.1), 2.8 + Math.sin(k * 1.257) * r, z + Math.cos(k * 1.257) * r, c * 0.8, 0.7);
    }
    /* mirrors, headlamps, tail lamps */
    for (let k = 0; k < 6; k++) put(s * (W + 1 + (k % 2) * 0.5), 7.6 + (k % 3) * 0.4, 5.6, c, 0.7);
    for (let x = 3.4; x < 6.7; x += 0.36) for (const y of [4.4, 4.9]) put(s * x, y, L + 0.2, 0.62, 1, 0.12);
    for (let x = 3.6; x < 6.8; x += 0.5) put(s * x, 6, -L - 0.1, 0.44, 0.52, 0.95);
    /* the beams, and what they do to the wet road */
    for (let i = 0; i < 480 / q; i++) { const d = rnd(i, s + 5) ** 0.8, r = (0.5 + d * 6.4) * Math.sqrt(rnd(i, s + 6)), a = rnd(i, s + 7) * 6.283; cloud.add(s * 5 + Math.cos(a) * r, 4.6 - d * 2.6 + Math.sin(a) * r * 0.42, L + 1 + d * 46, 0.44, 0.52 * (1 - d) ** 1.3, KIND.mover, CAR, 0.16); }
    for (let i = 0; i < 560 / q; i++) { const d = rnd(i, s + 8); cloud.add(s * 5 + (rnd(i, s + 9) - 0.5) * (3 + d * 12), 0.05, L + 3 + d * 40, 0.52, 0.66 * (1 - d) ** 1.2 * (0.4 + 0.8 * rnd(i, 10)), KIND.mover, CAR, 0.2); }
  }
  /* the grille and the bumper */
  for (const y of [3, 3.5, 4]) for (let x = -2.8; x <= 2.8; x += step * 0.8) put(x, y, L + 0.2, c * 0.9, 0.62);
  cloud.part([-W + 0.3, 1.4, -L + 0.5], [W - 0.3, 6.6, L - 0.4], KIND.mover, CAR);
  cloud.part([-W * 0.78, 6.6, -10.6], [W * 0.78, 10.7, 3.4], KIND.mover, CAR);
}

/** Someone in a long coat under an umbrella, seen from behind. They walk away from the viewer, down the street. */
function walker(cloud: Cloud, q: number) {
  const fine = q ** 0.7, step = 0.3 * fine, c = 0.3 * fine;
  const add = (x: number, y: number, z: number, cell: number, tone: number, kind = KIND.mover, hue = 0) => { cloud.add(x, y, z, cell, tone, kind, WALKER, hue); if (kind === KIND.mover && rnd(cloud.count, 7) < 0.34) cloud.add(x, -y, z, cell * 1.2, tone * 0.44, kind, WALKER, hue); };
  /** A round part of the body: rings from one height to the next. Light comes from the lamps ahead, so the rims are bright and the back is dark. */
  const round = (rings: [y: number, x: number, z: number, rx: number, rz: number][], base: number, kind = KIND.mover) => {
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1], rows = Math.max(1, Math.round(Math.abs(b[0] - a[0]) / step));
      for (let r = 0; r < rows; r++) {
        const p = a.map((v, j) => mix(v, b[j], r / rows)), n = Math.max(8, Math.round((6.283 * Math.max(p[3], p[4])) / step));
        for (let k = 0; k < n; k++) { const t = (k / n) * 6.283 + r * 0.3, x = Math.cos(t), z = Math.sin(t); add(p[1] + x * p[3], p[0], p[2] + z * p[4], c * 1.2, base + 0.5 * Math.max(0, Math.abs(x) - 0.72) * 3 * (x > 0 ? 1 : 0.55) + 0.05 * Math.sin(x * 9) + 0.06 * rnd(k, r), kind); }
      }
    }
  };
  for (const [s, kind] of [[-1, KIND.left], [1, KIND.right]] as const) round([[6.8, s * 0.85, 0, 0.86, 0.9], [3.6, s * 0.8, 0.05, 0.62, 0.68], [1, s * 0.8, 0.1, 0.44, 0.5], [0.5, s * 0.8, -0.35, 0.5, 1.15], [0, s * 0.8, -0.4, 0.5, 1.2]], 0.16, kind);
  /* the coat, wider at the hem; shoulders, neck and head */
  round([[3.6, 0, 0.1, 2.05, 1.6], [6.4, 0, 0, 1.75, 1.25], [7.9, 0, 0, 1.55, 1.08], [10, 0, 0, 1.95, 1.15], [10.8, 0, 0, 1.75, 1.05], [11.2, 0, 0, 1.1, 0.9], [11.5, 0, 0, 0.6, 0.65]], 0.2);
  round([[11.5, 0, -0.1, 0.55, 0.6], [12.1, 0, -0.1, 0.86, 0.95], [12.8, 0, -0.1, 0.95, 1.05], [13.5, 0, -0.1, 0.62, 0.7], [13.7, 0, -0.1, 0.1, 0.1]], 0.2);
  /* the slit in the back of it, and the hem */
  for (let y = 3.7; y < 6.6; y += step) add(0, y, 1.72 - (y - 3.6) * 0.13, c, 0.5);
  for (let t = 0; t < 6.28; t += 0.14 * fine) add(Math.cos(t) * 2.1, 3.6, 0.1 + Math.sin(t) * 1.65, c, 0.46);
  /* the arm that holds the umbrella, and the one that hangs */
  for (const [p, r] of [[[[10.6, 1.9, 0], [8.7, 2.5, -0.6], [9.6, 1.7, -1.7]], 0.5], [[[10.6, -1.9, 0], [8.4, -2.3, 0.3], [6.4, -2.2, -0.2]], 0.48]] as [number[][], number][]) for (let i = 0; i < 2; i++) for (let t = 0; t < 1; t += 0.12 * fine) for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283; add(mix(p[i][1], p[i + 1][1], t) + Math.cos(a) * r, mix(p[i][0], p[i + 1][0], t), mix(p[i][2], p[i + 1][2], t) + Math.sin(a) * r, c * 1.15, 0.2 + 0.4 * Math.max(0, Math.cos(a) * Math.sign(p[0][1]) - 0.3)); }
  /* the umbrella: eight panels, ribs, a hem that hangs between them, and the lamp light on top */
  const R = 6, Y = 12.3, ux = 0.5, uz = -0.5;
  for (let a = 0; a < 6.283; a += 0.05 * fine) for (let t = 0.04; t <= 1; t += (0.05 * fine) / Math.max(t, 0.3)) {
    const rib = Math.abs(((a / 6.283) * 8) % 1 - 0.5) * 2, x = Math.cos(a) * R * t, z = Math.sin(a) * R * t, y = Y + 3.7 * Math.cos(t * 1.42) + (1 - rib) * 0.42 * t * t;
    add(ux + x, y, uz + z, c * 1.35, 0.2 + 0.1 * (Math.floor((a / 6.283) * 8) % 2) + 0.5 * Math.max(0, 1 - t) ** 1.4 + 0.24 * Math.max(0, x / R) + 0.1 * rnd(a * 50, t * 50));
  }
  for (let k = 0; k < 8; k++) for (let t = 0; t <= 1.03; t += 0.035 * fine) { const a = ((k + 0.5) / 8) * 6.283 + Math.PI / 8; add(ux + Math.cos(a) * R * t, Y + 3.75 * Math.cos(Math.min(t, 1) * 1.42) + 0.06, uz + Math.sin(a) * R * t, c * 0.9, 0.7); }
  for (let a = 0; a < 6.283; a += 0.032 * fine) { const rib = Math.abs(((a / 6.283) * 8) % 1 - 0.5) * 2; add(ux + Math.cos(a) * R, Y + 0.56 + (1 - rib) * 0.42, uz + Math.sin(a) * R, c, 0.84); }
  for (let y = 8.8; y < Y + 4.9; y += 0.26 * fine) add(ux, y, uz, c, 0.8);
  cloud.part([-1.4, 5, -0.7], [1.4, 11, 0.7], KIND.mover, WALKER);
  cloud.part([-0.6, 11.6, -0.7], [0.6, 13.2, 0.5], KIND.mover, WALKER);
  cloud.part([ux - 3.6, Y + 1.2, uz - 3.6], [ux + 3.6, Y + 1.9, uz + 3.6], KIND.mover, WALKER);
}

/** Rain in short streaks, and haze that hangs between the houses. */
function weather(cloud: Cloud, end: number, q: number) {
  const long = 96 - end;
  for (let i = 0; i < (long * 7) / q; i++) {
    const x = (rnd(i, 1) - 0.5) * 84, y = rnd(i, 2) * 112, z = 90 - rnd(i, 3) * long, t = 0.24 + 0.4 * rnd(i, 4), far = 2 + Math.floor(rnd(i, 5) * 3);
    for (let k = 0; k < far; k++) cloud.add(x, y + k * 0.62, z, 0.27, t * (1 - k * 0.2), KIND.rain);
  }
  for (let i = 0; i < (long * 3.4) / q; i++) cloud.add((rnd(i, 11) - 0.5) * 76, rnd(i, 12) ** 1.6 * 70, 80 - rnd(i, 13) * long, 0.4 + rnd(i, 14) * 0.3, 0.06 + 0.3 * rnd(i, 15) ** 3, KIND.dust, -1, rnd(i, 16) > 0.7 ? 0.6 : 0);
}
