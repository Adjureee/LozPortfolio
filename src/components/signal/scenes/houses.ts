/* The houses along the street. One sees them at a slant, so what stands off a wall is drawn with the most care. */
import { AMBER, clamp, KIND, mix, rnd, type Cloud } from "../engine/cloud";
import { EDGE } from "../engine/walk";
import { circle, edge, rule, type Dot } from "./parts";

export type Put = (x: number, y: number, z: number, cell: number, tone: number, kind?: number, id?: number, hue?: number) => void;
/** How much of the street lamps reaches a front, at this height and this far down the street. */
export type Light = (side: number, y: number, z: number) => number;
/** Something solid on a front, from one corner to the other. It hides what is behind it. */
type Block = (u0: number, v0: number, u1: number, v1: number, o0: number, o1: number) => void;

const FLOOR = 23, GROUND = FLOOR + 2;
/** How far a house goes back behind its front, how deep its rooms are, and its shops. */
const DEEP = -14, ROOM = 6, SHOP = 8;
const line = (q: number) => 0.36 * q ** 0.6;
/** From here on a house is so coarse that small parts would only be noise. */
const plain = (q: number) => q > 2.4;
const at = (dot: Dot, u0: number): Dot => (u, v, o, s, t, h) => dot(u0 + u, v, o, s, t, h);

/** What a house is made of. No two neighbours are the same. */
const HOUSES = [
  { brick: false, arched: true, quoins: true, shutters: false, hoods: false, bays: false, rail: 0.1, cooler: 0, roof: "slate" },
  { brick: true, arched: false, quoins: false, shutters: false, hoods: true, bays: false, rail: 0, cooler: 0.26, roof: "tank" },
  { brick: false, arched: false, quoins: false, shutters: true, hoods: false, bays: false, rail: 0.34, cooler: 0, roof: "gable" },
  { brick: true, arched: false, quoins: true, shutters: false, hoods: false, bays: true, rail: 0, cooler: 0.1, roof: "slate" },
  { brick: false, arched: false, quoins: false, shutters: false, hoods: false, bays: false, rail: 1, cooler: 0.24, roof: "flat" }
] as const;
type House = (typeof HOUSES)[number];

/** Both sides of the street, house by house. `far` says how coarse a house may be. */
export function* houses(cloud: Cloud, put: Put, from: number, end: number, q: number, far: (z: number) => number, light: Light) {
  for (const side of [-1, 1]) for (let z = from, n = side > 0 ? 3 : 0; z > end; n++) {
    const wide = 25 + Math.floor(rnd(n, side + 4) * 3) * 6, floors = 2 + Math.floor(rnd(n, side + 7) * 2.6) + (z < end + 70 ? 1 : 0), back = rnd(n, side + 9) > 0.7 ? 3 : 0;
    house(cloud, put, HOUSES[(n * 2 + (side > 0 ? 1 : 0)) % 5], side, z - wide / 2, wide - 0.6, floors, back, n * 2 + (side > 0 ? 1 : 0), q * far(z - wide / 2), light);
    z -= wide;
    if (n % 3 === 2) yield;
  }
}

function house(cloud: Cloud, put: Put, is: House, side: number, mid: number, wide: number, floors: number, back: number, n: number, q: number, light: Light) {
  const face = EDGE + back, half = wide / 2, top = GROUND + floors * FLOOR, c = line(q);
  /** On the front: u to the right as seen from the road, v up, out over the pavement. What has a colour or stands in a room has its own light, the rest that of the street. */
  const dot: Dot = (u, v, out, cell, tone, hue = 0) => { const z = mid + u * side; put(side * (face - out), v, z, cell, hue || out < -0.5 ? tone : Math.min(0.92, tone * light(side, v, z)), 0, -1, hue); };
  const box: Block = (u0, v0, u1, v1, o0, o1) => {
    const x = [side * (face - o0), side * (face - o1)].sort((a, b) => a - b), z = [mid + u0 * side, mid + u1 * side].sort((a, b) => a - b);
    cloud.solid([x[0], v0, z[0]], [x[1], v1, z[1]], -1);
  };
  const columns = Math.max(2, Math.round(wide / 10.5)), gap = wide / columns, w = gap * 0.31;

  /* its corners: a pipe of light, or stones that are long and short in turn */
  for (const s of [-1, 1]) {
    rule(dot, s * half, 0, s * half, top, 0, 0.6 * q, c, 0.5);
    if (is.quoins && !plain(q)) for (let v = 1, k = 0; v < top - 3; v += 3.1, k++) { const long = k % 2 ? 3.4 : 2.1, a = Math.min(s * half, s * (half - long)), b = Math.max(s * half, s * (half - long)); rule(dot, a, v, b, v, 0.5, 0.7 * q, c * 0.9, 0.6); rule(dot, s * (half - long), v, s * (half - long), v + 2.9, 0.5, 1 * q, c * 0.9, 0.42); }
  }
  cornice(dot, box, half, top, is.roof === "flat" ? 1.2 : 2.8, q);

  const stairs = is.hoods && floors > 2, bay = is.bays ? (n % 2 ? 0 : columns - 1) : -1;
  for (let f = 0; f < floors; f++) {
    const y = GROUND + f * FLOOR, sill = y + 6.4, head = y + 18;
    /* the band between two floors, which stands off the wall */
    for (const [v, t] of [[y, 0.62], [y - 1, 0.34]]) rule(dot, -half, v, half, v, 1, (t > 0.5 ? 0.6 : 0.9) * q, c, t);
    box(-half, y - (f ? 5 : 2), half, sill, DEEP, 0);
    box(-half, head, half, y + FLOOR - (f === floors - 1 ? 0 : 5) + 0.01, DEEP, 0);
    wall(dot, -half + 0.6, half - 0.6, y + 0.8, y + FLOOR - 1.8, is.brick, n, q, (u, v) => v > sill - 0.8 && v < head + 0.8 && Math.abs(((u + half) % gap) - gap / 2) < w + 0.7);
    for (let k = 0; k <= columns; k++) box(Math.max(-half, -half + (k - 0.5) * gap + w), sill, Math.min(half, -half + (k + 0.5) * gap - w), head, DEEP, 0);
    for (let k = 0; k < columns; k++) {
      const u = -half + (k + 0.5) * gap, seed = n * 97 + f * 13 + k, lit = rnd(seed, 31) > 0.36, here = at(dot, u), solid: Block = (u0, v0, u1, v1, o0, o1) => box(u + u0, v0, u + u1, v1, o0, o1);
      if (k === bay) { box(u - w, sill, u + w, head, DEEP, -0.2); continue; }
      window_(here, w, sill, head, lit, seed, -side, is.arched, q);
      solid(-w, sill, w, head, DEEP, lit ? -ROOM - 0.5 : -1.4);
      if (is.hoods) hood(here, w, head, f, q);
      if (is.shutters) shutters(here, w, sill, head, seed, q);
      const extra = rnd(seed, 32);
      if (is.rail < 1 && f > 0 && extra < is.rail) balcony(here, solid, Math.min(gap / 2 - 0.5, w + 2), y + 3.6, 5.6, seed, q);
      else if (extra > 1 - is.cooler) cooler(here, solid, y + 1.1, q);
      else if (lit && extra > 0.5 && !is.shutters && !plain(q)) flowers(here, w, sill, seed, q);
    }
    if (is.rail === 1 && f > 0) balcony(dot, box, half - 1.6, y + 1.6, 5.2, n + f, q);
  }
  if (bay >= 0) bays(at(dot, -half + (bay + 0.5) * gap), (u0, v0, u1, v1, o0, o1) => { const u = -half + (bay + 0.5) * gap; box(u + u0, v0, u + u1, v1, o0, o1); }, w, floors, n, side, q);

  ground(dot, box, half, n, is.brick, -side, q);
  /* rain pipes down the front, with a bend at the foot */
  for (const u of rnd(n, 23) > 0.5 ? [half - 1.4] : [half - 1.4, -half + 1.6]) { rule(dot, u, 3, u, top - 2, 1, 0.62 * q, c, 0.8); for (let v = 8; v < top; v += 11.5) rule(dot, u - 0.8, v, u + 0.8, v, 1.3, 0.3 * q, c * 0.8, 0.7); }
  if (stairs) fire(dot, box, -half + 7.4, floors, q);
  roof(cloud, put, dot, box, is, side, face, mid, half, columns, top, n, q);
}

/** The wall between the windows, stone by stone. They almost touch, so that they read as a wall and take the light as one. */
function wall(dot: Dot, u0: number, u1: number, v0: number, v1: number, brick: boolean, n: number, q: number, hole: (u: number, v: number) => boolean, much = 1) {
  const row = (brick ? 1.3 : 2.1) * q, step = (brick ? 1.95 : 2.1) * q, size = Math.min(row, step) * 0.78;
  for (let v = v0 + row / 2, r = 0; v < v1; v += row, r++) for (let u = u0 + (r % 2 ? step : step / 2); u < u1; u += step) {
    if (hole(u, v)) continue;
    /* where rain has run down it is darker */
    const wet = 0.78 + 0.22 * Math.sin(u * 1.7 + n) * Math.sin(u * 0.6 + n * 2);
    const tone = much * wet * (0.2 + 0.15 * rnd(u * 17 + v, n));
    dot(u, v, 0, size / Math.sqrt(tone), tone); // a dim light is also a small one
  }
}

/** The edge under the roof, on brackets. */
function cornice(dot: Dot, box: Block, half: number, top: number, out: number, q: number) {
  const c = line(q);
  for (const [o, v, t] of [[out, top, 0.8], [out, top - 0.9, 0.5], [out * 0.62, top - 1.7, 0.42], [out * 0.3, top - 2.5, 0.34]].slice(0, plain(q) ? 1 : 4)) {
    rule(dot, -half, v, half, v, o, 0.52 * q, c, t);
    for (const s of [-1, 1]) for (let k = 0.3; k < o; k += 0.6 * q) dot(s * half, v, k, c, t);
  }
  if (out > 2 && !plain(q)) for (let u = -half + 1.2; u < half; u += 2.6 * Math.max(1, q * 0.8)) { rule(dot, u, top - 5, u, top - 1.8, 0.5, 0.6 * q, c * 0.9, 0.5); dot(u, top - 3, 1.2, c, 0.56); dot(u, top - 2.2, 1.8, c, 0.6); }
  box(-half, top - 1.2, half, top, 0, out - 0.1);
}

/** A window: a frame set back in the wall, and behind it a lit room with its own depth, or dark glass. From the street only the far side wall of a room can be seen. */
function window_(dot: Dot, w: number, sill: number, head: number, lit: boolean, seed: number, far: number, arched: boolean, q: number) {
  const c = line(q), tall = head - sill, warm = 0.5 + 0.45 * rnd(seed, 33), bar = rnd(seed, 34), glow = lit ? 0.6 : 0;
  /** The upper end of the opening at u. */
  const over = (u: number) => (arched ? head - 2.6 + 2.6 * Math.sqrt(Math.max(0, 1 - (u / w) ** 2)) : head);
  for (const [o, t, h, step] of [[0.2, lit ? 0.76 : 0.52, 0, 0.56 * q], [-1, lit ? 0.8 : 0.3, glow, 0.95 * q]] as const) {
    if (o < 0 && plain(q)) break;
    for (const s of [-1, 1]) rule(dot, s * w, sill, s * w, over(w), o, step, c, t, h);
    if (arched) for (let a = 0; a <= Math.PI; a += step / w) dot(Math.cos(a) * w, head - 2.6 + Math.sin(a) * 2.6, o, c, t, h); else rule(dot, -w, head, w, head, o, step, c, t, h);
  }
  /* the stones of the arch */
  if (arched && !plain(q)) for (let a = 0.12; a < 3.1; a += 0.41) rule(dot, Math.cos(a) * (w + 0.5), head - 2.6 + Math.sin(a) * 3.1, Math.cos(a) * (w + 1.9), head - 2.6 + Math.sin(a) * 4.5, 0.5, 0.5 * q, c * 0.9, 0.56);
  /* the sill */
  for (const [v, o, t] of [[sill - 0.4, 1.3, 0.78], [sill - 1, 1.1, 0.42]].slice(0, plain(q) ? 1 : 2)) rule(dot, -w - 0.8, v, w + 0.8, v, o, (t > 0.5 ? 0.54 : 0.9) * q, c, t);
  if (bar > 0.35 && !plain(q)) rule(dot, 0, sill, 0, head, -1, 0.72 * q, c * 0.86, lit ? 0.6 : 0.36, glow);
  if (bar < 0.7 && !plain(q)) rule(dot, -w, sill + tall * 0.62, w, sill + tall * 0.62, -1, 0.72 * q, c * 0.86, lit ? 0.6 : 0.36, glow);
  if (!lit) {
    /* cold light from the sky on the glass */
    for (let k = 0; k < 3; k++) rule(dot, -w + 0.6, sill + 1 + k * 1.6, w - 0.6, sill + 3.6 + k * 1.6 + w, -1.1, 0.8 * q, c * 0.8, 0.22 - k * 0.04);
    return;
  }
  const bright = 0.72 + 0.28 * rnd(seed, 35), what = rnd(seed, 36), blind = what > 0.72, cloth = what < 0.46 ? 0.5 : 0;
  /* the room: back wall, far wall and ceiling */
  for (let v = sill + 0.4; v < head; v += 1.05 * q) {
    const t = bright * (0.5 + 0.5 * ((v - sill) / tall));
    for (let u = -w + 0.3; u < w; u += (blind ? 1.05 : 1.7) * q) if (v < over(u)) dot(u, v, blind ? -1.3 : -ROOM, 1.1 * q, t * (blind ? 0.62 + 0.24 * Math.sin(v * 5) : 0.72 + 0.2 * rnd(u * 9 + v, seed)), warm);
    if (!blind) for (let d = 1.6; d < ROOM; d += 1.2 * q) dot(far * w, v, -d, 1.1 * q, t * 0.86 * (1 - d * 0.04), warm);
    /* curtains, in folds, drawn to both sides */
    if (cloth) for (const s of [-1, 1]) for (let u = w; u > w * (0.42 + 0.2 * ((v - sill) / tall)); u -= 0.72 * q) if (v < over(u)) dot(s * u, v, -1.6 + Math.sin(u * 5) * 0.3, 0.78 * q, t * (0.66 + 0.34 * Math.sin(u * 5)), warm * 0.7);
  }
  if (blind) return;
  for (let d = 1.4; d < ROOM - 0.6; d += 1.5 * q) for (let u = -w + 0.4; u < w; u += 1.5 * q) dot(u, head - 0.2 - (arched ? 1.6 : 0), -d - 0.6, 1 * q, bright * 0.86, warm);
  /* a lamp that hangs in it, and something on the wall */
  const hangs = head - 4.4;
  for (let k = 0; k < 6; k++) dot(Math.cos(k * 1.05) * 0.9, hangs, -3.4 + Math.sin(k * 1.05) * 0.9, 0.6 * q, 1, 0.3);
  dot(0, hangs - 0.4, -3.4, 0.9 * q, 1, 0.15);
  rule(dot, 0, hangs, 0, head - 0.4, -3.4, 0.4 * q, 0.3 * q, 0.8, 0.4);
  if (rnd(seed, 37) > 0.5) for (const v of [sill + 4, sill + 7]) { for (let d = 2; d < ROOM; d += 0.5 * q) dot(far * (w - 0.1), v, -d, c, 1, 0.2); for (let d = 2.4; d < ROOM - 0.2; d += 0.8) if (rnd(d, seed) > 0.2) rule(dot, far * (w - 0.1), v, far * (w - 0.1), v + 0.8 + rnd(d, seed) * 1.3, -d, 0.42 * q, c, 0.24, 0.5); }
  else edge(at(dot, -w * 0.2), w * 0.4, sill + 5.4, sill + 9, 0.4 - ROOM, 0.4 * q, c, 0.95, 0.15);
}

/** A stone over a window that keeps the rain off: a gable or a straight one, in turn from floor to floor. */
function hood(dot: Dot, w: number, head: number, f: number, q: number) {
  const c = line(q), a = w + 1.2, y = head + 1;
  for (const [o, v, t] of [[1.7, y, 0.76], [0.3, y - 0.6, 0.4]]) rule(dot, -a, v, a, v, o, 0.5 * q, c, t);
  if (f % 2) { rule(dot, -a, y + 0.9, a, y + 0.9, 1.7, 0.5 * q, c, 0.6); return; }
  for (const s of [-1, 1]) for (const [o, t] of [[1.7, 0.8], [0.4, 0.4]]) rule(dot, s * a, y, 0, y + 2.4, o, 0.5 * q, c, t);
}

/** Two shutters, folded back. Most stand off the wall a little. */
function shutters(dot: Dot, w: number, sill: number, head: number, seed: number, q: number) {
  const c = line(q), wide = w * 0.86;
  for (const s of [-1, 1]) {
    const open = 0.15 + 0.7 * rnd(seed, 40 + s), u1 = s * (w + 0.3 + Math.cos(open) * wide), o1 = 0.3 + Math.sin(open) * wide;
    const leaf = (k: number, v: number, cell: number, tone: number) => dot(mix(s * (w + 0.3), u1, k), v, mix(0.3, o1, k), cell, tone);
    for (const k of [0, 1]) for (let v = sill; v <= head; v += 0.52 * q) leaf(k, v, c, 0.7);
    for (let v = sill; v <= head + 0.1; v += Math.max(1.16, 1.05 * q)) for (let k = 0.14; k < 0.95; k += (0.8 * q) / wide) leaf(k, v, 0.66 * q ** 0.8, v < sill + 0.2 || v > head - 1 || Math.abs(v - (sill + head) / 2) < 0.6 ? 0.6 : 0.34);
  }
}

/** A box with plants before a window. */
function flowers(dot: Dot, w: number, sill: number, seed: number, q: number) {
  const c = line(q);
  for (const v of [sill + 0.2, sill + 1.5]) rule(dot, -w, v, w, v, 2.2, 0.5 * q, c, 0.62);
  for (let i = 0; i < 30 / q; i++) { const u = (rnd(i, seed) - 0.5) * 2 * w, r = rnd(i, seed + 1); dot(u, sill + 1.5 + r * 1.9, 1.7 + (rnd(i, seed + 2) - 0.5) * 1.6, 0.4 * q ** 0.7, 0.36 + 0.5 * r); }
}

function rail(dot: Dot, w: number, y: number, deep: number, q: number) {
  const c = line(q) * 0.94;
  for (const v of [y + 2.4, y + 5.2]) { rule(dot, -w, v, w, v, deep, 0.42 * q, c, v > y + 4 ? 0.95 : 0.5); for (const s of [-1, 1]) for (let o = 0; o < deep; o += 0.44 * q) dot(s * w, v, o, c, 0.66); }
  const n = Math.round((w * 2) / 1.7);
  for (let k = 0; k <= n; k++) rule(dot, -w + (k / n) * w * 2, y, -w + (k / n) * w * 2, y + 5.2, deep, 0.56 * q, c * 0.8, 0.56);
}

/** A balcony with its slab, its rail, and what people keep there. */
function balcony(dot: Dot, box: Block, w: number, y: number, deep: number, seed: number, q: number) {
  const c = line(q);
  box(-w, y - 0.8, w, y, 0, deep);
  for (const v of [y, y - 0.8]) { rule(dot, -w, v, w, v, deep, 0.42 * q, c, 0.86); for (const s of [-1, 1]) for (let o = 0; o < deep; o += 0.44 * q) dot(s * w, v, o, c, 0.62); }
  /* what carries it */
  for (const u of w > 9 ? [-w + 1, -w / 3, w / 3, w - 1] : [-w + 1, w - 1]) for (let t = 0; t <= 1; t += 0.16 * q) dot(u, y - 0.8 - (1 - t) * 3, t * deep * 0.7, c, 0.56);
  rail(dot, w, y, deep, q);
  /* plants along the rail, washing on a line, or a chair */
  const what = rnd(seed, 55);
  if (what < 0.5) for (let i = 0; i < (w * 9) / q; i++) { const u = Math.round((rnd(i, seed) - 0.5) * w * 0.9) * 2, r = rnd(i, seed + 4); if (rnd(u, seed) > 0.4) dot(u + (r - 0.5) * 1.9, y + 5 + rnd(i, seed + 5) * 2.4 - Math.abs(r - 0.5) * 2, deep - 0.4 + (rnd(i, seed + 6) - 0.5) * 1.4, 0.42 * q ** 0.7, 0.4 + 0.44 * r); }
  else if (what < 0.8) {
    const hem = [-0.7, -0.2, 0.36, 0.76].map((k) => k * w);
    rule(dot, -w, y + 11.4, w, y + 11.4, deep - 1, 0.6 * q, c * 0.7, 0.5);
    hem.forEach((u, i) => { const wide = 1.2 + rnd(i, seed) * 0.8, long = 3 + rnd(i, seed + 1) * 2.4; for (let v = 0; v < long; v += 0.78 * q) for (let x = -wide; x <= wide; x += 0.78 * q) dot(u + x, y + 11.2 - v, deep - 1 + Math.sin(x * 2 + v) * 0.2, 0.74 * q, 0.4 + 0.2 * Math.sin(x * 3)); });
  }
}

/** The outside part of an air conditioner. */
function cooler(dot: Dot, box: Block, y: number, q: number) {
  const c = 0.32 * q ** 0.6;
  box(-2.7, y, 2.7, y + 4, 0, 2.5);
  edge(dot, 2.7, y, y + 4, 2.6, 0.38 * q, c, 0.76);
  edge(dot, 2.7, y, y + 4, 0.2, 0.7 * q, c * 0.8, 0.4);
  for (const r of [0.6, 1.2, 1.7]) circle(dot, -0.7, y + 2, r, 2.7, 0.42 * q, c * 0.8, r > 1.5 ? 0.8 : 0.5);
  for (let k = 0; k < 4; k++) rule(dot, 1.6, y + 0.8 + k * 0.8, 2.4, y + 0.8 + k * 0.8, 2.7, 0.3 * q, c * 0.8, 0.56);
  rule(dot, 2.7, y + 1, 3.6, y - 3.6, 0.5, 0.5 * q, c * 0.8, 0.5);
}

/** Windows that stand out over the pavement, one above the other. Their near side faces whoever comes down the street. */
function bays(dot: Dot, box: Block, w: number, floors: number, n: number, near: number, q: number) {
  const c = line(q), b = w + 1.7, a = w - 0.5, out = 5.2, y0 = GROUND + 1.4, y1 = GROUND + floors * FLOOR - 5, plan: [number, number][] = [[-b, 0], [-a, out], [a, out], [b, 0]];
  /** Round the bay at one height. */
  const round = (v: number, grow: number, step: number, cell: number, tone: number, hue = 0) => { for (let i = 0; i < 3; i++) { const [p, r] = [plan[i], plan[i + 1]], m = Math.max(1, Math.round(Math.hypot(r[0] - p[0], r[1] - p[1]) / step)); for (let k = 0; k <= m; k++) dot(mix(p[0], r[0], k / m) * (1 + grow / b), v, mix(p[1], r[1], k / m) + grow, cell, tone, hue); } };
  for (const [u, o] of plan) if (o) rule(dot, u, y0, u, y1, o, 0.5 * q, c, 0.86);
  for (const s of [-1, 1]) rule(dot, s * b, y0, s * b, y1, 0.2, 0.6 * q, c, 0.5);
  for (let f = 0; f < floors; f++) {
    const y = GROUND + f * FLOOR, sill = y + 7, head = Math.min(y + 18.6, y1 - 1), seed = n * 61 + f, lit = rnd(seed, 71) > 0.24, warm = 0.45 + 0.4 * rnd(seed, 72);
    for (const [v, g, t] of [[sill, 0.5, 0.86], [sill - 0.8, 0.3, 0.44], [head, 0.1, 0.66], [head + 1.2, 0.5, 0.74]]) round(v, g, 0.52 * q, c, t);
    /* the panes: cloth behind the glass in front, and light in the side that is seen */
    for (let v = sill + 0.7; v < head; v += 0.98 * q) {
      const t = lit ? (0.5 + 0.4 * ((v - sill) / 12)) * (0.8 + 0.2 * rnd(seed, 73)) : 0.12;
      for (let u = -a + 0.5; u < a; u += 0.98 * q) dot(u, v, out - 0.5, 0.9 * q, t * (0.72 + 0.28 * Math.sin(u * 4)), lit ? warm : 0);
      for (let k = 0.12; k < 0.95; k += (0.92 * q) / 5.6) dot(near * mix(a, b, k), v, mix(out, 0, k) - 0.35, 0.92 * q, t * (0.86 + 0.14 * Math.sin(k * 20)), lit ? warm : 0);
    }
    rule(dot, 0, sill, 0, head, out, 0.5 * q, c * 0.9, 0.74);
    rule(dot, near * (a + b) * 0.5, sill, near * (a + b) * 0.5, head, out / 2 + 0.1, 0.5 * q, c * 0.9, 0.74);
    /* a panel under each pane */
    if (f) { edge(dot, a - 0.7, y + 0.6, sill - 2, out + 0.1, 0.6 * q, c * 0.8, 0.44); round(y - 0.6, 0.2, 0.6 * q, c * 0.9, 0.5); }
  }
  /* a small roof on it, and a foot that carries it */
  for (let k = 0; k <= 1; k += 0.2 * q) { round(y1 + k * 3.4, 0.8 - k * out, 0.8 * q, 0.62 * q, 0.44 - k * 0.12); round(y0 - k * 3.6, -k * out * 0.9, 0.7 * q, c, 0.6 - k * 0.2); }
  box(-a, y0, a, y1, 0, out - 0.75);
  box(-(a + b) / 2, y0, (a + b) / 2, y1, 0, out / 2 - 0.55);
}

/** The ground floor: a shutter, a lit shop window or a door, some with an awning over it. No names, because these shops are nobody's. */
function ground(dot: Dot, box: Block, half: number, n: number, brick: boolean, far: number, q: number) {
  const c = line(q), top = GROUND, parts = half > 15 ? 3 : 2, wide = (half * 2) / parts;
  box(-half, 17.6, half, top - 1.9, DEEP, 0);
  for (let k = 0; k <= parts; k++) box(Math.max(-half, -half + k * wide - 1), 0, Math.min(half, -half + k * wide + 1), 17.7, DEEP, 0);
  wall(dot, -half + 0.6, half - 0.6, 18, top - 1.8, brick, n, q, () => false, 1.1);
  /* pillars between the shops, with a foot and a head */
  for (let k = 0; k <= parts; k++) { const u = clamp(-half + k * wide, -half + 1, half - 1); for (const s of [-1, 1]) rule(dot, u + s * 0.9, 0.4, u + s * 0.9, 17.6, 0.7, 0.52 * q, c, 0.6); for (const [v, t] of [[2.4, 0.7], [16.4, 0.7], [17.6, 0.84]]) rule(dot, u - 1.2, v, u + 1.2, v, 0.9, 0.4 * q, c, t); }
  for (const [v, o, t] of [[19.2, 1.2, 0.7], [22.4, 1.2, 0.7]]) rule(dot, -half, v, half, v, o, 0.54 * q, c, t);
  for (let k = 0; k < parts; k++) {
    const mid = -half + (k + 0.5) * wide, w = wide / 2 - 1.2, seed = n * 41 + k, what = rnd(seed, 51), here = at(dot, mid);
    edge(here, w, 0.2, 17.4, 0.1, 0.5 * q, c, 0.66);
    if (what < 0.34) {
      /* a roller shutter */
      box(mid - w, 0, mid + w, 17.6, DEEP, -0.8);
      for (let v = 1; v < 16; v += Math.max(0.95, 0.8 * q)) rule(here, -w + 0.4, v, w - 0.4, v, -0.4, 0.62 * q, 0.5 * q, 0.42 + 0.12 * rnd(v, seed));
      for (const o of [0.6, 1.4]) rule(here, -w, 16.4 + o * 0.4, w, 16.4 + o * 0.4, o, 0.5 * q, c, 0.76);
      rule(here, -1.6, 2.2, 1.6, 2.2, 0, 0.4 * q, c, 0.9);
    } else if (what < 0.76) shop(here, (u0, v0, u1, v1, o0, o1) => box(mid + u0, v0, mid + u1, v1, o0, o1), w, seed, far, q);
    else door(here, (u0, v0, u1, v1, o0, o1) => box(mid + u0, v0, mid + u1, v1, o0, o1), w, seed, brick, q);
    if (rnd(seed, 53) > 0.5 && what < 0.76) awning(here, w, q);
  }
}

/** A lit shop window with shelves, deep enough to look into. */
function shop(dot: Dot, box: Block, w: number, seed: number, far: number, q: number) {
  const c = line(q), warm = 0.4 + 0.5 * rnd(seed, 52);
  box(-w, 0, w, 17.6, DEEP, -SHOP - 0.4);
  box(-w, 0, w, 3, DEEP, 0);
  for (let v = 3.2; v < 17; v += 1.05 * q) { const t = 0.48 + 0.44 * (v / 17); for (let u = -w + 0.4; u < w; u += 1.4 * q) dot(u, v, -SHOP, 1.1 * q, t * (0.7 + 0.25 * rnd(u * 5 + v, seed)), warm); for (let d = 0.8; d < SHOP; d += 1.2 * q) dot(far * w, v, -d, 1 * q, t * 0.8, warm); }
  for (let d = 1; d < SHOP; d += 1.5 * q) for (let u = -w + 0.5; u < w; u += 1.5 * q) dot(u, 17, -d, 1 * q, 0.86, warm);
  for (const v of [6.4, 9.8, 13.2]) { rule(dot, -w + 0.6, v, w - 0.6, v, 1.8 - SHOP, 0.46 * q, c, 1, 0.2); for (let u = -w + 1; u < w - 1; u += 1.3) if (rnd(u * 7 + v, seed) > 0.25) edge((a, b, o, s, t, h) => dot(u + a, v + b, o, s, t, h), 0.44, 0.2, 1.2 + rnd(u + v, seed) * 1.3, 2 - SHOP, 0.44 * q, c * 0.8, 0.8, 0.5); }
  /* lamps that hang in a row, a transom, and bars */
  for (const u of [-w * 0.6, 0, w * 0.6]) { rule(dot, u, 13.6, u, 17, -3, 0.5 * q, c * 0.7, 0.7, 0.4); for (let a = 0; a < 6.2; a += 0.9 * q) dot(u + Math.cos(a) * 0.9, 13.3, -3 + Math.sin(a) * 0.9, 0.5 * q, 1, 0.2); dot(u, 12.8, -3, 0.9 * q, 1, 0.1); }
  for (const u of [-w / 3, w / 3]) rule(dot, u, 3, u, 17, 0, 0.5 * q, c, 0.8);
  for (const [v, o] of [[3, 0.5], [14.4, 0]]) rule(dot, -w, v, w, v, o, 0.42 * q, c, 0.86);
  for (const u of [-w * 0.66, 0, w * 0.66]) edge(at(dot, u), w * 0.27, 0.8, 2.4, 0.2, 0.5 * q, c * 0.8, 0.44);
  /* what it throws on the pavement */
  for (let d = 0.6; d < 15; d += 1 * q) for (let u = -w - d * 0.1; u < w + d * 0.1; u += 1.1 * q) dot(u, 0.1, d, 0.7 * q, 0.5 * Math.exp(-d * 0.14) * (0.6 + 0.6 * rnd(u * 3 + d, seed)), warm + 0.2);
}

/** A front door with glass over it, a lamp on each side, and two steps. */
function door(dot: Dot, box: Block, w: number, seed: number, brick: boolean, q: number) {
  const c = line(q);
  box(-w, 0, w, 17.6, DEEP, -1.6);
  edge(dot, 3.6, 1.6, 12.6, -1.2, 0.42 * q, c, 0.8);
  for (const s of [-1, 1]) for (const [a, b] of [[2.4, 5.6], [6.4, 11.8]]) edge(at(dot, s * 1.7), 1.2, a, b, -1.1, 0.46 * q, c * 0.8, 0.5);
  rule(dot, 0, 1.6, 0, 12.6, -1.1, 0.42 * q, c * 0.9, 0.7);
  for (const s of [-1, 1]) dot(s * 0.5, 7, -0.8, 0.6 * q, 1, AMBER);
  /* the glass over it, like half a wheel */
  for (let r = 0.8; r < 3.6; r += 0.8 * q) for (let a = 0.05; a < 3.1; a += (0.9 * q) / r) dot(Math.cos(a) * r, 12.9 + Math.sin(a) * r * 0.9, -1.4, 0.7 * q, 0.62, 0.6);
  for (const r of [3.6, 4.4]) for (let a = 0; a <= 3.15; a += (0.42 * q) / r) dot(Math.cos(a) * r, 12.8 + Math.sin(a) * r * 0.9, r > 4 ? 0.4 : -1, c, 0.82);
  for (let a = 0.52; a < 2.8; a += 0.52) rule(dot, 0, 12.8, Math.cos(a) * 3.5, 12.8 + Math.sin(a) * 3.2, -1.2, 0.5 * q, c * 0.8, 0.7);
  for (const [v, o] of [[0.8, 3], [1.6, 1.6]]) for (const x of [0, 0.5]) rule(dot, -4.8, v - x, 4.8, v - x, o, 0.44 * q, c, 0.7);
  box(-4.8, 0, 4.8, 1.5, 0, 1.6);
  for (const s of [-1, 1]) {
    for (const [v, r] of [[9.8, 0.4], [11.6, 0.7]]) for (let a = 0; a < 6.3; a += 0.4 / r) dot(s * 5.4 + Math.cos(a) * r, v, 1.2 + Math.sin(a) * r, 0.24, 0.8, 0.5);
    for (const v of [10.3, 10.8]) dot(s * 5.4, v, 1.2, 0.62, 1, 0.35);
    rule(dot, s * 5.4, 11.7, s * 5.4, 12.4, 0.6, 0.24, 0.24, 0.7);
    for (let i = 0; i < 46 / q; i++) { const d = rnd(i, seed + s); dot(s * 5.4 + (rnd(i, seed + 1) - 0.5) * (1 + d * 5), 10.6 - d * 9, 0.3 + rnd(i, seed + 2) * 1.6, 0.5 * q, 0.42 * (1 - d), 0.7); }
    /* a tree in a pot */
    for (const [v, r] of [[0.2, 0.9], [2.4, 1.2]]) circle((u, o, _, size, tone) => dot(s * 6.6 + u, v, 3 + o, size, tone), 0, 0, r, 0, 0.4 * q, c, 0.7);
    for (let i = 0; i < 60 / q; i++) { const a = rnd(i, seed + 7) * 6.28, v = rnd(i, seed + 8), r = 1.5 * Math.sin(v * 2.8 + 0.2); dot(s * 6.6 + Math.cos(a) * r, 2.6 + v * 5, 3 + Math.sin(a) * r, 0.42 * q ** 0.7, 0.3 + 0.4 * v); }
  }
  for (const s of [-1, 1]) wall(dot, s < 0 ? -w + 0.4 : 4.8, s < 0 ? -4.8 : w - 0.4, 0.8, 17, brick, seed, q, () => false, 1.1);
}

/** Cloth in stripes over a steel frame, with a hem. */
function awning(dot: Dot, w: number, q: number) {
  const c = line(q), deep = 8, stripe = (u: number) => Math.floor((u + 40) / 1.9) % 2;
  for (let d = 0; d <= deep; d += 0.8 * q) for (let u = -w - 0.6; u <= w + 0.6; u += 0.8 * q) dot(u, 19.6 - d * 0.42, d, 0.78 * q, (stripe(u) ? 0.5 : 0.2) * (1 - d * 0.02));
  for (let u = -w - 0.6; u <= w + 0.6; u += 0.5 * q) for (let k = 0; k < 1.9 - 0.7 * Math.abs(Math.sin(((u + 40) / 1.9) * Math.PI)) ** 0.5; k += 0.5 * q) dot(u, 16.2 - k, deep, 0.46 * q, stripe(u) ? 0.72 : 0.3);
  rule(dot, -w - 0.6, 16.3, w + 0.6, 16.3, deep, 0.42 * q, c, 0.95);
  for (const s of [-1, 1]) for (let d = 0; d <= deep; d += 0.42 * q) { dot(s * (w + 0.6), 19.6 - d * 0.42, d, c, 0.85); dot(s * (w + 0.4), 15 + d * 0.15, d, c * 0.9, 0.5); }
}

/** Fire stairs: a landing on every floor and a flight between them. */
function fire(dot: Dot, box: Block, u: number, floors: number, q: number) {
  const w = 6, deep = 6.4, c = 0.34 * q ** 0.6, here = at(dot, u);
  for (let f = 0; f < floors; f++) {
    const y = FLOOR + 4 + f * FLOOR;
    box(u - w, y - 0.5, u + w, y, 0.4, deep);
    for (const v of [y, y - 0.5]) rule(here, -w, v, w, v, deep, 0.42 * q, c, 0.9);
    for (const s of [-1, 1]) for (let o = 0.4; o < deep; o += 0.46 * q) here(s * w, y, o, c, 0.7);
    rail(here, w, y, deep, q);
    if (f === floors - 1) continue;
    /* the flight, its steps and its rail */
    const s = f % 2 ? 1 : -1;
    for (let k = 0; k <= 14; k++) { const t = k / 14, x = s * w * (1.6 * t - 0.8); rule(here, x, y + FLOOR * t, x + 0.9, y + FLOOR * t, deep - 1.6, 0.38 * q, c, 0.78); for (const o of [deep - 0.4, deep - 2.8]) here(x, y + FLOOR * t, o, c, 0.8); }
    for (const [o, v] of [[deep - 0.4, 0], [deep - 0.4, 4.4]]) rule(here, -s * w * 0.8, y + v, s * w * 0.8, y + FLOOR + v, o, 0.46 * q, c, v ? 0.7 : 0.92);
  }
}

/** What a house ends in against the sky. */
function roof(cloud: Cloud, put: Put, dot: Dot, box: Block, is: House, side: number, face: number, mid: number, half: number, columns: number, top: number, n: number, q: number) {
  const c = line(q), z = mid + (rnd(n, 61) - 0.5) * half;
  if (is.roof === "slate") {
    /* a steep roof of slates with windows in it */
    const high = 15, lean = 7;
    for (let v = 0.6, r = 0; v < high; v += 1.25 * q, r++) for (let u = -half + 0.8 + (r % 2) * 0.8 * q; u < half - 0.4; u += 1.65 * q) dot(u, top + v, -(v / high) * lean + 0.4, 1.1 * q, 0.16 + 0.16 * rnd(u * 7 + v, n) + 0.1 * (v / high));
    for (const v of [0, high]) rule(dot, -half, top + v, half, top + v, v ? -lean : 0.3, 0.52 * q, c, v ? 0.76 : 0.4);
    for (const s of [-1, 1]) for (let t = 0; t <= 1; t += (0.6 * q) / high) dot(s * half, top + t * high, -t * lean, c, 0.6);
    for (let k = 0; k < 4; k++) box(-half, top + (k * high) / 4, half, top + ((k + 1) * high) / 4, DEEP - 4, -((k + 1) * lean) / 4 - 0.6);
    for (let k = 0; k < columns; k++) {
      const u = (-half * (columns - 1)) / columns + (k * half * 2) / columns, seed = n * 31 + k, lit = rnd(seed, 65) > 0.5, here = at(dot, u);
      edge(here, 2.3, top + 2.4, top + 9.4, 0.5, 0.5 * q, c, lit ? 0.86 : 0.6);
      for (const s of [-1, 1]) { rule(here, s * 3, top + 9.4, 0, top + 12.6, 0.9, 0.5 * q, c, 0.86); for (let o = 0.4; o > -4; o -= 0.6 * q) here(s * 2.4, top + 9.4, o, c, 0.5); }
      rule(here, 0, top + 2.4, 0, top + 9.4, 0.4, 0.5 * q, c * 0.8, 0.6);
      for (let v = 3; v < 9.2; v += 1 * q) for (let x = -1.8; x < 2; x += 1 * q) dot(u + x, top + v, 0.1, 0.94 * q, lit ? 0.68 + 0.2 * rnd(x + v, seed) : 0.12, lit ? 0.7 : 0);
      box(u - 2.3, top + 1, u + 2.3, top + 9.6, -5, -0.1);
    }
    chimney(dot, box, half - 3.4, top + 8, n, q);
  } else if (is.roof === "gable") {
    /* the front goes up into a point, with a round window */
    const high = half * 0.72;
    wall(dot, -half + 0.5, half - 0.5, top + 0.4, top + high, is.brick, n, q, (u, v) => (v - top + 1.6) / high > 1 - Math.abs(u) / half || Math.hypot(u, v - top - high * 0.36) < 3.2);
    for (const s of [-1, 1]) for (const [o, v, t] of [[1.6, 0.6, 0.9], [1.6, -0.5, 0.5], [0, 0.6, 0.34]]) rule(dot, s * (half + 0.6), top + v - 0.4, 0, top + high + v, o, 0.52 * q, c, t);
    for (const [r, t] of [[2.8, 0.84], [2.1, 0.5]]) circle(dot, 0, top + high * 0.36, r, 0.3, 0.46 * q, c, t);
    for (let r = 0.5; r < 2.6; r += 0.9 * q) for (let a = 0; a < 6.2; a += (0.95 * q) / r) dot(Math.cos(a) * r, top + high * 0.36 + Math.sin(a) * r, 0.1, 0.8 * q, 0.72, 0.6);
    for (let k = 0; k < 6; k++) box(-half * (1 - (k + 1) / 6.2), top + (k * high) / 6, half * (1 - (k + 1) / 6.2), top + ((k + 1) * high) / 6, DEEP, -0.4);
    chimney(dot, box, -half + 4, top + 3, n, q);
  } else {
    /* a low wall with a rail, a tank on legs, vents and aerials */
    rule(dot, -half, top + 3.4, half, top + 3.4, 0, 0.52 * q, c, 0.5);
    for (let u = -half; u <= half; u += 3.2) rule(dot, u, top, u, top + 3.4, 0, 0.7 * q, c * 0.8, 0.4);
    const x = side * (face + 9);
    if (is.roof === "tank") {
      for (let v = top + 5; v < top + 15; v += 1.2 * q) for (let a = 0; a < 6.28; a += 0.24 * q) cloud.add(x + Math.cos(a) * 5, v, z + Math.sin(a) * 5, 1 * q, 0.14 + 0.36 * Math.max(0, -side * Math.cos(a)));
      for (const v of [top + 5, top + 10, top + 15]) for (let a = 0; a < 6.28; a += 0.1 * q) cloud.add(x + Math.cos(a) * 5.1, v, z + Math.sin(a) * 5.1, c, 0.62);
      for (let a = 0; a < 6.28; a += 0.5) cloud.line([x + Math.cos(a) * 5, top + 15, z + Math.sin(a) * 5], [x, top + 18.4, z], 0.8 * q, c * 0.9, 0.42);
      for (const a of [0.8, 2.4, 3.9, 5.5]) cloud.line([x + Math.cos(a) * 4, top, z + Math.sin(a) * 4], [x + Math.cos(a) * 4, top + 5, z + Math.sin(a) * 4], 0.5 * q, c, 0.6);
      cloud.solid([x - 3.4, top + 5, z - 3.4], [x + 3.4, top + 15, z + 3.4], -1);
    } else {
      edge(at(dot, half * 0.3), 4, top, top + 8, -5, 0.6 * q, c, 0.5);
      box(half * 0.3 - 4, top, half * 0.3 + 4, top + 8, DEEP, -5.2);
    }
    const px = side * (face + 2), pz = mid - half * 0.5, high = 16 + rnd(n, 63) * 12;
    cloud.line([px, top, pz], [px, top + high, pz], 0.5 * q, c, 0.62);
    for (let k = 0; k < 5; k++) cloud.line([px, top + high - 1 - k * 1.8, pz - 3 + k * 0.4], [px, top + high - 1 - k * 1.8, pz + 3 - k * 0.4], 0.5 * q, c * 0.9, 0.56);
    put(px, top + high + 0.6, pz, 0.9, 0.9, KIND.twinkle, -1, AMBER);
  }
}

/** A stack of brick with its pots, and thin smoke from one of them. */
function chimney(dot: Dot, box: Block, u: number, y: number, n: number, q: number) {
  const c = line(q), high = 12, here = at(dot, u);
  wall(here, -2.4, 2.4, y, y + high, true, n, q, () => false, 1.3);
  for (const s of [-1, 1]) rule(here, s * 2.5, y, s * 2.5, y + high, 0.1, 0.5 * q, c, 0.6);
  for (const v of [high, high - 1.2]) rule(here, -3, y + v, 3, y + v, 0.6, 0.46 * q, c, 0.74);
  for (const x of [-1.5, 0, 1.5]) { for (const s of [-0.5, 0.5]) rule(here, x + s, y + high, x + s, y + high + 2.6, 0, 0.5 * q, c, 0.66); rule(here, x - 0.6, y + high + 2.6, x + 0.6, y + high + 2.6, 0, 0.4 * q, c, 0.8); }
  box(u - 2.4, y, u + 2.4, y + high, -5, -0.1);
}

/** What stands on the pavement: posts with a chain, a bicycle against a wall, bins. */
export function pavement(cloud: Cloud, from: number, end: number, kerb: number, q: number) {
  /* small things keep their shape, however coarse the street is */
  const fine = Math.max(1, q ** 0.4);
  for (const s of [-1, 1]) {
    for (let z = from - 6, k = 0; z > end + 8; z -= 9.6, k++) {
      if (k % 6 > 3) continue;
      const x = s * (kerb + 2.6), c = 0.2 * fine;
      for (const a of [0, 2.1, 4.2]) cloud.line([x + Math.cos(a) * 0.42, 1.3, z + Math.sin(a) * 0.42], [x + Math.cos(a) * 0.36, 5.2, z + Math.sin(a) * 0.36], 0.5 * fine, c * 1.2, 0.4);
      for (const [y, r] of [[4.6, 0.46], [5.4, 0.36]]) for (let a = 0; a < 6.2; a += (0.3 * fine) / r) cloud.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, c, 0.7);
      if (k % 6 < 3) for (let t = 0.04; t < 1; t += 0.05 * fine) cloud.add(x, 4.4 - Math.sin(t * Math.PI) * 1.5, z - t * 9.6, c, 0.5);
    }
    for (let z = from - 34 - (s > 0 ? 22 : 0), k = 0; z > end + 20; z -= 47, k++) {
      const x = s * (EDGE - 2.2), c = 0.21 * fine, dot: Dot = (u, v, o, size, tone) => cloud.add(x - s * (o + v * -0.12), 1.3 + v, z + u, size, tone);
      if ((k + (s > 0 ? 1 : 0)) % 2) {
        /* a bicycle */
        for (const u of [-2.9, 2.9]) { circle(dot, u, 1.9, 1.9, 0, 0.27 * fine, c, 0.7); circle(dot, u, 1.9, 0.26, 0, 0.2, c, 0.7); for (let a = 0; a < 3.1; a += 0.79) rule(dot, u - Math.cos(a) * 1.7, 1.9 - Math.sin(a) * 1.7, u + Math.cos(a) * 1.7, 1.9 + Math.sin(a) * 1.7, 0, 0.6 * fine, c * 0.7, 0.3); }
        for (const [a, b, d, e] of [[-2.9, 1.9, -1, 4.4], [-1, 4.4, 2, 4.8], [2.9, 1.9, 1.9, 5.9], [-0.4, 1.7, -1.2, 5.2], [-0.4, 1.7, 2.1, 4.5], [-2.9, 1.9, -0.4, 1.7], [-1.9, 5.3, -0.5, 5.3], [1.9, 5.9, 2.9, 6.1]]) rule(dot, a, b, d, e, 0, 0.26 * fine, c * 1.1, 0.78);
      } else {
        /* two bins */
        for (const u of [-1.7, 1.7]) { for (const v of [0.2, 4.4, 5]) circle((a, o, _, size, tone) => dot(u + a, v, 1.4 + o, size, tone), 0, 0, v > 4 ? 1.5 : 1.2, 0, 0.32 * fine, c, v > 4 ? 0.7 : 0.4); for (let a = 0; a < 6.2; a += 0.5) rule(dot, u + Math.cos(a) * 1.3, 0.2, u + Math.cos(a) * 1.45, 4.4, 1.4 + Math.sin(a) * 1.35, 0.4 * fine, c, 0.36); }
        cloud.solid([Math.min(x, x - s * 2.6), 1.3, z - 2.9], [Math.max(x, x - s * 2.6), 6, z + 2.9], -1);
      }
    }
  }
}
