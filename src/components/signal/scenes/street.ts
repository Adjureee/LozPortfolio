import { AMBER, clamp, Cloud, type Drawing, fitted, KIND, mix, pack, rnd, turnOf, type Scene, type Vec3 } from "../engine/cloud";
import { crisp, sample, stretch } from "../engine/photo";
import { BOARD, CAR, EDGE, GAP, KERB, placeOf, SCREEN, sideOf, STAND, Walk, WALKER } from "../engine/walk";
import { houses, pavement, type Light, type Put } from "./houses";
import { circle, edge, rule, sign, type Dot } from "./parts";

/** What hangs over the street: a photo when the CMS has one, else the title. */
export type Poster = { title: string; date: string; photo: ImageBitmap | null };
export type Street = {
  scene: Scene;
  walk: Walk;
  /** The size of each picture. Where it hangs is `placeOf`. */
  boards: { w: number; h: number; /** Whether its photo could be read. */ photo: boolean }[];
};

/** Ids for things that are never pointed at. */
const ASIDE = 1500;

/** The achievements as screens over a wet street at night. */
export function street(key: string, posters: Poster[], font: string, most: number, narrow: boolean): Drawing<Street> {
  /* measured: this many lights at full detail, and half as many when it is twice as coarse */
  return fitted(most, (q) => build(key, posters, font, q, narrow), Math.max(1, ((183_000 + 102_000 * posters.length) / most) * 1.02));
}

/** Things right before the lens are drawn with thinner lines. */
const thin = (z: number) => clamp((70 - z) / 96, 0.32, 1);

/** Where the street lamps stand, and on which side. */
function lampsOf(boards: number, end: number): [z: number, side: number][] {
  const last = -46 - (boards - 1) * GAP, all: [z: number, side: number][] = [[last - 54, 1], [last - 60, -1], [last - 98, 1]];
  for (let i = 0; i < boards; i++) all.push([placeOf(i).at[2] + 38, -sideOf(i)], [placeOf(i).at[2] - 13, sideOf(i)]);
  return all.filter(([z]) => z > end + 6);
}
/** How high a lamp hangs, and how far from the middle of the road. */
const LAMP = 41, HANGS = KERB + 2.4 - 11;

function* build(key: string, posters: Poster[], font: string, q: number, narrow: boolean): Drawing<Street> {
  const cloud = new Cloud(), walk = new Walk(posters.length), end = walk.end;
  /** A light, and what the wet road gives back of it. */
  const put: Put = (x, y, z, cell, tone, kind = 0, id = -1, hue = 0) => {
    cloud.add(x, y, z, cell, tone, kind, id, hue);
    if (!kind && y > 0.3 && y < 56 && tone > 0.45 && rnd(cloud.count, 9) < 0.22) cloud.add(x, -y, z, cell * 1.2, tone * 0.44 * (1 - y / 62), KIND.water, -1, hue);
  };

  const all = lampsOf(posters.length, end);
  /** A front is bright where a lamp hangs before it, and dark between two lamps and above them. */
  const light: Light = (side, y, z) => {
    let sum = 0.54;
    for (const [lz, s] of all) { const x = EDGE - s * side * HANGS, dz = z - lz, dy = y - LAMP, d2 = x * x + dy * dy + dz * dz; if (d2 < 9000) sum += ((900 * x) / d2 ** 1.5) * (dy > 2 ? 0.42 : 1); }
    return Math.min(sum, y < 24 ? 1.05 : 1.3);
  };
  /* the places one looks round from: a house is drawn as fine as it is ever seen */
  const eyes = [62, ...posters.map((_, i) => placeOf(i).at[2] + STAND * 0.95)];
  yield* houses(cloud, put, 92, end, q, (z) => clamp(Math.min(...eyes.map((e) => (z > e + 20 ? 200 : Math.hypot(34, e - z)))) / 78, 0.7, 2.6), light);
  yield;
  road(cloud, end, q);
  pavement(cloud, 86, end, KERB, q);
  lamps(cloud, put, all, q);
  const boards: Street["boards"] = [];
  for (const [i, p] of posters.entries()) { yield; boards.push(board(cloud, put, p, i, font, q, narrow)); }
  yield;
  wires(cloud, end, q);
  skyline(cloud, end, q);
  /* what moves is small, and it is what the eye follows */
  car(cloud, Math.max(0.8, q * 0.66));
  walker(cloud, Math.max(0.66, q * 0.5));
  weather(cloud, end, q);
  return {
    walk, boards,
    scene: { key, cloud, moves: walk, walk: { view: () => walk.view(), dist: STAND }, w: BOARD + (narrow ? 5 : 9), h: 42, target: [0, 0, 0], yaw: 0, pitch: 0, mode: 1, glow: 0.55, sway: 0.7, blur: 0.14, front: 0, fog: 0.0024 }
  };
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
  for (let i = 0; i < (long * 21) / q; i++) {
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
function lamps(cloud: Cloud, put: Put, all: [z: number, side: number][], q: number) {
  all.forEach(([z, s], n) => {
    const x = s * (KERB + 2.4), top = LAMP, reach = 11, head: Vec3 = [x - s * reach, top + 0.4, z], c = 0.36 * q ** 0.6 * thin(z);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; cloud.line([x + Math.cos(a) * 0.62, 1.3, z + Math.sin(a) * 0.62], [x + Math.cos(a) * 0.42, top, z + Math.sin(a) * 0.42], 0.72 * q, c, 0.3 + 0.4 * Math.max(0, Math.cos(a) * -s)); }
    for (const [y, r] of [[1.5, 1.4], [4.6, 1.1], [5, 0.9], [22, 0.8]]) for (let a = 0; a < 6.28; a += 0.4 * q) cloud.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, c, 0.62);
    cloud.solid([x - 0.5, 1.3, z - 0.5], [x + 0.5, top, z + 0.5], -1);
    /* the arm bends over the road */
    for (let t = 0; t <= 1; t += 0.035 * q) for (const o of [-0.25, 0.25]) cloud.add(x - s * reach * t, top + Math.sin(t * Math.PI * 0.5) * 2.6 + o, z, c, 0.66);
    for (let u = -3.2; u <= 3.2; u += 0.42 * q) for (const [y, w] of [[1.2, 0.7], [0.5, 1.2]]) for (const o of [-w, w]) cloud.add(head[0] + u, head[1] + y, z + o, c, 0.7);
    for (let u = -2.7; u <= 2.7; u += 0.5 * q) for (const o of [-0.7, 0, 0.7]) put(head[0] + u, head[1], z + o, 0.6 * q ** 0.6 * thin(z), 1, 0, -1, 0.5);
    /* rain and haze in its light */
    for (let i = 0; i < 420 / q; i++) {
      const d = rnd(i, n + 81) ** 1.3, r = (2.4 + d * 13) * Math.sqrt(rnd(i, n + 82)), a = rnd(i, n + 83) * 6.283;
      cloud.add(head[0] + Math.cos(a) * r, head[1] - d * 40, z + Math.sin(a) * r, 0.4, 0.46 * (1 - d) ** 1.4 * (1 - r / 18), KIND.dust, -1, 0.7);
    }
    /* the pool of light, and the long streak that a wet road makes of it */
    for (let i = 0; i < 600 / q; i++) { const r = 15 * Math.sqrt(rnd(i, n + 84)), a = rnd(i, n + 85) * 6.283; cloud.add(head[0] + Math.cos(a) * r, 0, z + Math.sin(a) * r * 1.2, 0.56, 0.56 * (1 - r / 15.5) * (0.5 + 0.7 * rnd(i, n + 86)), KIND.twinkle, -1, 0.75); }
    for (let i = 0; i < 260 / q; i++) { const d = rnd(i, n + 87); cloud.add(head[0] + (rnd(i, n + 88) - 0.5) * (1.6 + d * 2), -top * (0.55 + 0.75 * d), z, 0.66, 0.7 * (1 - Math.abs(d - 0.5)), KIND.water, -1, 0.62); }
  });
}

/** A screen over the street: the photo or the words, its frame, its lamps, a walkway, and the steel that carries it. */
function board(cloud: Cloud, put: Put, { title, date, photo }: Poster, i: number, font: string, q: number, narrow: boolean): Street["boards"][number] {
  const { at: [cx, cy, cz], turn } = placeOf(i), side = sideOf(i), s = Math.sin(turn), c = Math.cos(turn);
  const w = BOARD, h = photo ? clamp((BOARD * photo.height) / photo.width, 22, 30) : 25, a = w / 2, b = h / 2, cell = 0.4 * q ** 0.7, step = 0.42 * q ** 0.8;
  const dot: Dot = (u, v, out, size, tone, hue = 0) => put(cx + u * c + out * s, cy + v, cz + out * c - u * s, size, tone, 0, -1, hue);
  /** The part that lights up when the board is pointed at. */
  const rim: Dot = (u, v, out, size, tone) => cloud.add(cx + u * c + out * s, cy + v, cz + out * c - u * s, size, tone, 0, SCREEN + i);
  /** A box in the directions of the board. */
  const box = (u0: number, v0: number, u1: number, v1: number, o0: number, o1: number) => { const x = cx * c - cz * s, z = cz * c + cx * s; cloud.slab([x + u0, cy + v0, z + o0], [x + u1, cy + v1, z + o1], turn); };

  const n = Math.round(Math.max(56, 140 / q ** 0.5)), d = w / n, m = Math.round(h / d);
  /** A light of the screen itself. They come on row by row from the middle outwards, like an old picture tube, but not all of a row at once. */
  const shine = (u: number, v: number, size: number, tone: number, hue: number) => {
    const turn = 0.6 * Math.abs(v / b) + 0.18 * Math.abs(u / a) + 0.22 * rnd(cloud.count, 12);
    cloud.add(...world(u, v, 0), size, tone, KIND.screen, turnOf(SCREEN + i, turn), hue);
    /* the wet road gives it back, longer than it is and broken by the water. The pavement does not */
    if (Math.abs(cx + u * c) < KERB - 1 && rnd(cloud.count, 13) < 0.8) cloud.add(cx + u * c, -2 - (b + v) * 0.8, cz - u * s, size * 1.3, Math.min(1, tone * (1.3 - 0.4 * ((b + v) / h))), KIND.mirror, turnOf(SCREEN + i, turn), hue);
  };
  /** What it throws on the road and on the wall beside it. */
  const spill = (hueOf: (k: number) => number) => {
    for (let k = 0; k < 900 / q; k++) { const far = rnd(k, i + 31) ** 1.5, u = (rnd(k, i + 32) - 0.5) * (w + far * 14), z = 2 + far * 44; cloud.add(cx + u * c + z * s, 0.06, cz + z * c - u * s, 0.6, 0.36 * (1 - far) * (0.4 + 0.9 * rnd(k, i + 33)), KIND.screen, turnOf(SCREEN + i, 0.3 + far * 0.7), hueOf(clamp(u / w + 0.5, 0, 0.999))); }
    for (let k = 0; k < 420 / q; k++) { const far = rnd(k, i + 34) ** 1.4; cloud.add(side * (EDGE - 0.3), 6 + rnd(k, i + 35) * 54, cz + 5 + far * 34, 0.95 * q ** 0.6, 0.34 * (1 - far) * (0.5 + 0.7 * rnd(k, i + 36)), KIND.screen, turnOf(SCREEN + i, 0.4 + far * 0.6), hueOf(0.5 + side * 0.49)); }
  };
  if (photo) {
    const { tone, rgb } = sample(photo, n, m), even = stretch(tone), sharp = crisp(even, n, m, 3, 0.65), mean = even.reduce((x, y) => x + y, 0) / even.length;
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const k = y * n + x, t = clamp((0.09 + sharp[k]) * (1.24 - mean * 0.34), 0.06, 1), most = Math.max(rgb[k * 3], rgb[k * 3 + 1], rgb[k * 3 + 2], 0.12);
      const hue = pack([0, 1, 2].map((j) => mix([0.9, 0.9, 0.93][j], rgb[k * 3 + j] / most, 0.55)) as [number, number, number]);
      shine((x + 0.5) * d - a, b - (y + 0.5) * d, (d * 0.86) / Math.sqrt(Math.max(t, 0.16)), t, hue);
    }
    /* the colour of the picture, from left to right */
    const strips = Array.from({ length: 8 }, (_, j) => {
      const sum = [0, 0, 0];
      for (let y = 0; y < m; y += 2) for (let x = Math.floor((j * n) / 8); x < ((j + 1) * n) / 8; x += 2) for (let p = 0; p < 3; p++) sum[p] += rgb[(y * n + x) * 3 + p];
      const most = Math.max(...sum, 1e-6);
      return pack(sum.map((v) => mix(0.92, v / most, 0.6)) as [number, number, number]);
    });
    spill((k) => strips[Math.floor(k * 8)]);
  } else {
    sign((u, v, _, size, tone, hue = 0) => shine(u, v, size, tone, hue), title, font, 0, date ? 2 : 0, w - 5, h - (date ? 9 : 4), 0.05, 3.4 / q ** 0.4, 4, 0.95);
    for (let v = -b + 1; v < b; v += 0.8 * q ** 0.7) for (let u = -a + 1; u < a; u += 0.8 * q ** 0.7) shine(u, v, 0.8 * q ** 0.7, 0.14 + 0.06 * rnd(u * 7 + v, i), 0);
    spill(() => 0);
  }
  box(-a - 0.9, -b - 0.9, a + 0.9, b + 0.9, -3, -0.12);

  /* while it is off one sees dark glass in plates, and a small lamp that waits */
  for (let k = 1; k < 6; k++) rule(dot, -a + (k * w) / 6, -b, -a + (k * w) / 6, b, -0.05, 0.9 * q, cell * 0.7, 0.24);
  for (let k = 1; k < 4; k++) rule(dot, -a, -b + (k * h) / 4, a, -b + (k * h) / 4, -0.05, 0.9 * q, cell * 0.7, 0.24);
  for (const [u, v] of [[0, 0], [0.3, 0], [0, 0.3], [0.3, 0.3]]) dot(a - 1.4 + u, -b - 1.05 + v, 0.8, 0.34, 1, AMBER);

  /* the frame, in depth, with a bolt in each corner */
  edge(rim, a + 0.7, -b - 0.7, b + 0.7, 0.5, step, cell, 0.96);
  for (const [o, g, t] of [[0.5, 1.3, 0.72], [-1.4, 1.3, 0.5], [-3, 1.3, 0.42]]) edge((u, v, oo, z, tt, hue) => dot(u, v, oo, z, tt, hue), a + g, -b - g, b + g, o, step * (o < 0 ? 1.5 : 1), cell, t);
  for (const x of [-1, 1]) for (const y of [-1, 1]) circle(rim, x * (a + 1), y * (b + 1), 0.34, 0.7, 0.3, 0.3, 1);

  /* its name and date on a strip under it */
  const strip = -b - 4.8;
  box(-a, strip - 2.2, a, strip + 2.2, -1.6, -0.1);
  edge((u, v, o, z, t, hue) => dot(u, v + strip, o, z, t, hue), a, -2.4, 2.4, 0.2, step, cell * 0.9, 0.6);
  const fine = narrow ? 7 : 7 / q ** 0.5; // letters this small on a phone need every dot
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
