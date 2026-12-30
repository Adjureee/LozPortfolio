import type { Commit } from "@/lib/evidence-rules";
import { AMBER, clamp, Cloud, type Drawing, KIND, mix, pack, rnd, type Scene, type Vec3 } from "../engine/cloud";
import { crisp, lettering, sample, stretch } from "../engine/photo";
import { AIM, layoutOf, PART, Rack, REACH, RINGS, SLOTS, TURN, UNITS } from "../engine/rack";
import type { Box } from "./core";
import { circle, edge, type Dot } from "./parts";

/** What stands on the front of a unit. */
export type Face = { title: string; ring: string; cover: ImageBitmap | null; commits: Commit[] };
export type Vault = {
  scene: Scene;
  rack: Rack;
  /** Each unit seen from its own front: x along the rim, z outwards. */
  boxes: Box[];
  rings: { name: string; bottom: number; top: number }[];
  /** The wall that the pointer stops at, and the rim that a hand turns. */
  wall: number; rim: number;
  /** Where the front of a unit is when it has been turned and slid out. */
  front: (unit: number) => Vec3;
  /** How much wider that picture is than it is high. */
  shape: number;
  /** The corners of the picture on a unit wherever it is right now: top left, top right, bottom right, bottom left. Null when the unit has none. */
  cover: (unit: number) => Vec3[] | null;
};

/** The wall, the front of a shut door, and the front of a unit, from the middle of the tower. */
const WALL = 38.2, DOOR = 39.2, FRONT = 40.6;
const W = 21, H = 14, RING = 19.4, BODY = 16.8, RIM = 41.8;
const FLOOR = -9;
/** The picture on the front of a unit, and how high it begins. */
const COVER = { w: W - 1.7, h: H - 4.1, foot: 3.3 };
/** With lights to spare everything is drawn finer, up to this. */
const FINEST = 0.78;
/** One light for each commit fits on a label up to this many. */
const LABEL = 300;

/**
 * The projects as a round store: a ring for each year, and in it a unit for each project that slides out on rails.
 * A cover is `across` dots wide. On a narrow screen the tower stands to the left, so the names of the rings fit beside it.
 * More years need more lights than there are, so everything is drawn a little coarser until it fits in `most`.
 */
export function* vault(key: string, faces: Face[], sign: string, font: string, most: number, across: number, narrow: boolean): Drawing<Vault> {
  /* how many lights it takes at full detail, measured on towers of 1 to 10 rings; a coarser one takes fewer, but not in proportion */
  const coarser = (count: number) => (count / most) ** 1.25;
  let q = Math.max(FINEST, coarser((43_000 + 20_000 * layoutOf(faces.map((f) => f.ring)).rings.length + 2500 * faces.length) * 1.06)), v = yield* build(key, faces, sign, font, q, across / q ** 0.4, narrow);
  for (let i = 0; i < 3 && v.scene.cloud.count > most; i++) v = yield* build(key, faces, sign, font, (q *= coarser(v.scene.cloud.count) * 1.02), across / q ** 0.4, narrow);
  return v;
}

function* build(key: string, faces: Face[], sign: string, font: string, q: number, across: number, narrow: boolean): Drawing<Vault> {
  const cloud = new Cloud(), layout = layoutOf(faces.map((f) => f.ring)), rack = new Rack(layout), boxes: Box[] = [], rings: Vault["rings"] = [];
  const top = layout.rings.length * RING, full = Math.max(1, faces.length / 9);

  /** A point on the tower, and its reflection when it is near the ground. */
  const put = (t: number, r: number, y: number, cell: number, tone: number, kind = 0, id = -1, hue = 0) => {
    cloud.add(Math.sin(t) * r, y, Math.cos(t) * r, cell, tone, kind, id, hue);
    if (y < 24 && tone > 0.3 && r > WALL && rnd(cloud.count, 9) < 0.4) cloud.add(Math.sin(t) * r, FLOOR * 2 - y * 0.8, Math.cos(t) * r, cell, tone * 0.42 * (1 - (y - FLOOR) / 34), kind || KIND.water, id, hue);
  };
  const round = (r: number, y: number, step: number, cell: number, tone: number, kind = 0, hue = 0) => {
    const n = Math.round((r * Math.PI * 2) / step);
    for (let i = 0; i < n; i++) put((i / n) * Math.PI * 2, r, y, cell, tone, kind, -1, hue);
  };
  /** The flat front of a door or unit: u along it, v up, out towards the viewer. */
  const flat = (angle: number, y: number, r: number, kind: number, id: number): Dot => {
    const s = Math.sin(angle), c = Math.cos(angle);
    return (u, v, out, cell, tone, hue = 0) => { const x = u * c + (r + out) * s, z = (r + out) * c - u * s; put(Math.atan2(x, z), Math.hypot(x, z), y + v, cell, tone, kind, id, hue); };
  };

  for (const [n, { name, units }] of layout.rings.entries()) {
    yield;
    const kind = KIND.ring + (n % RINGS), ball = KIND.ball + (n % RINGS), y = n * RING, face = y + 1.4;
    rings.push({ name, bottom: y, top: y + BODY });
    cylinder(cloud, WALL, y, y + BODY);

    /* rims: a bright edge, a dark groove, a second edge */
    for (const [r, dy, tone, step] of [[RIM, 0, 0.62, 0.5], [RIM, 0.55, 0.34, 0.8], [RIM - 0.9, 0.95, 0.5, 0.6], [RIM - 0.9, BODY - 0.95, 0.5, 0.6], [RIM, BODY - 0.45, 0.34, 0.8], [RIM, BODY, 0.78, 0.46]]) round(r, y + dy, step * q, 0.36 * q, tone, kind);
    /* the marks of a safe dial along the lower rim */
    for (let i = 0; i < 200; i++) for (let k = 0; k < (i % 20 ? (i % 5 ? 1 : 2) : 4); k++) put((i / 200) * Math.PI * 2, RIM + 0.05, y + 0.28 - k * 0.32, 0.26 * q, i % 20 ? 0.5 : 0.95, kind);

    /* under each ring the bearing it runs on: two tracks, the balls between them, and lamp light from inside */
    for (const [r, dy, tone] of [[RIM - 2.6, -0.35, 0.7], [RIM - 2.6, -2.2, 0.62], [RIM - 4.4, -1.3, 0.5]]) round(r, y + dy, 0.62 * q, 0.38 * q, tone, 0, AMBER);
    for (let i = 0; i < 90; i++) for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, t = ((i + 0.5) / 90) * Math.PI * 2 + (Math.cos(a) * 0.62) / RIM; put(t, RIM - 2.2, y - 1.28 + Math.sin(a) * 0.62, 0.26 * q, 0.42 + 0.5 * Math.max(0, Math.sin(a)), ball, -1, k > 5 ? 0.7 : 0); }

    const phase = units.length % 2 ? 0 : 0.5;
    for (let k = 0; k < SLOTS; k++) {
      yield;
      const angle = (k - SLOTS / 2 + phase) * TURN, unit = units.find((u) => Math.abs(layout.seats[u].angle - angle) < 0.01);
      post(flat(angle + TURN / 2, face, RIM - 1.1, kind, -1), q);
      if (unit === undefined) door(flat(angle, face, DOOR, kind, -1), n * SLOTS + k, q);
      else {
        /* a part that answers when the unit is drawn out. Past the last unit that can move there is nothing to answer to */
        const part = (what: number, r: number) => flat(angle, face, r, kind, unit < UNITS ? unit + what * UNITS : -1), body = flat(angle, face, FRONT, kind, unit < UNITS ? unit : -1);
        front(body, faces[unit], font, q, Math.round(across / Math.min(1.7, Math.sqrt(full))));
        drawer(body, faces[unit], q);
        slot(flat(angle, face, DOOR, kind, -1), q);
        clamps(part(PART.clamp, FRONT), q);
        bolts(part(PART.bolt, FRONT), q);
        rails(part(PART.rail, FRONT), q);
        if (unit < UNITS) inside(part(PART.inside, DOOR), q);
      }
    }
    units.forEach((u) => {
      boxes[u] = [[-W / 2, face, FRONT - 17], [W / 2, face + H, FRONT]];
      if (u < UNITS) cloud.slab([-W / 2 + 0.1, face + 0.1, FRONT - 17], [W / 2 - 0.1, face + H * 0.5, FRONT - 0.7], layout.seats[u].angle, u);
      if (u < UNITS) cloud.slab([-W / 2 + 0.1, face + 0.1, FRONT - 0.9], [W / 2 - 0.1, face + H - 0.1, FRONT - 0.12], layout.seats[u].angle, u);
    });
  }

  base(cloud, round, q);
  yield;
  crown(cloud, put, round, top, sign, font, q);
  yield;
  gantry(cloud, top, q);
  yield;
  shaft(cloud, top, q);
  yield;
  far(cloud, q);
  const height = top + 9;
  return {
    rack, boxes, rings, wall: WALL, rim: RIM,
    shape: COVER.w / COVER.h,
    cover: (unit) => {
      if (!faces[unit].cover) return null;
      const a = rack.angleOf(unit), r = FRONT + rack.out[unit] * REACH, y = layout.seats[unit].ring * RING + 1.4 + COVER.foot;
      return [[-1, 1], [1, 1], [1, 0], [-1, 0]].map(([s, up]) => { const u = (s * COVER.w) / 2; return [Math.sin(a) * r + Math.cos(a) * u, y + up * COVER.h, Math.cos(a) * r - Math.sin(a) * u]; });
    },
    front: (unit) => [Math.sin(AIM) * (FRONT + 8), layout.seats[unit].ring * RING + 1.4 + H / 2, Math.cos(AIM) * (FRONT + 8)],
    scene: { key, cloud, moves: rack, w: RIM * 2 + 30, h: height + 40, target: [narrow ? 10 : 2, height / 2 - 7.5, 0], yaw: 0, pitch: 0.2, mode: 1, glow: 0.5, sway: 0.7, blur: 0.28, front: 38, fog: 0.004 }
  };
}

/** A round wall out of flat pieces. */
function cylinder(cloud: Cloud, r: number, y0: number, y1: number) {
  const n = 40, half = Math.tan(Math.PI / n) * r;
  for (let i = 0; i < n; i++) cloud.slab([-half, y0, r - 4], [half, y1, r], (i / n) * Math.PI * 2);
}

/** The front of a unit: its cover in the middle, and under it a label with one light for each commit. */
function front(dot: Dot, face: Face, font: string, q: number, across: number) {
  const { w, h, foot } = COVER, s = w / across, up = Math.round(h / s);
  edge(dot, W / 2, 0, H, 0, 0.36 * q, 0.32 * q, 0.7);
  edge(dot, W / 2 - 0.45, 0.45, H - 0.45, 0.05, 0.62 * q, 0.26 * q, 0.42);
  if (face.cover) {
    const { tone, rgb } = sample(face.cover, across, up), even = stretch(tone), lit = crisp(even, across, up, 3, 0.7), mean = even.reduce((a, b) => a + b, 0) / even.length;
    for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
      const i = y * across + x, t = (0.08 + lit[i] * 0.9) * (1 - mean * 0.1), most = Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 0.12);
      const hue = pack([0, 1, 2].map((k) => mix([0.86, 0.9, 0.96][k], rgb[i * 3 + k] / most, 0.5)) as [number, number, number]);
      dot((x + 0.5) * s - w / 2, foot + h - (y + 0.5) * s, 0, (s * 0.84) / Math.sqrt(Math.max(t, 0.16)), t, hue);
    }
  } else {
    /* no picture in the CMS: the name itself, on a plate */
    const words = lettering(face.title, across, up, font, 4);
    for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
      const t = words[y * across + x], ground = x % 4 === 1 && y % 4 === 1;
      if (t > 0.25 || ground) dot((x + 0.5) * s - w / 2, foot + h - (y + 0.5) * s, 0, s * (t > 0.25 ? 0.95 : 0.8), t > 0.25 ? 0.3 + Math.min(1, t * 1.5) * 0.6 : 0.2);
    }
  }
  /* a hairline under the picture, a pull and a lamp */
  for (let u = -w / 2; u <= w / 2; u += 0.42 * q) dot(u, 2.95, 0.04, 0.24 * q, 0.5);
  for (let u = -3.2; u <= 3.2; u += 0.32 * q) for (const [v, out] of [[0.1, 1.3], [-0.3, 1.3], [0.1, 0.9]]) dot(u, v, out, 0.3 * q, 0.86);
  for (const u of [-3.2, 3.2]) for (let out = 0; out < 1.3; out += 0.3) dot(u, 0, out, 0.28 * q, 0.7);
  circle(dot, W / 2 - 1.5, 1.7, 0.5, 0.1, 0.36, 0.26 * q, 0.7);
  dot(W / 2 - 1.5, 1.7, 0.14, 0.6, 1, AMBER);
  /* the commits, oldest first from the left: the owner's bright, the team's dim. Left out when there is not a light for each */
  if (face.commits.length > LABEL) return;
  const row = 60, gap = (w - 2.6) / row;
  face.commits.forEach(([, , mine], i) => dot(-w / 2 + 0.2 + (i % row) * gap, 2.45 - Math.floor(i / row) * 0.42, 0.06, gap * (mine ? 0.92 : 0.8), mine ? 0.94 : 0.4));
}

/** What holds the front shut: an angle over each corner with a screw in it. They lift off when it is drawn out. */
function clamps(dot: Dot, q: number) {
  for (const a of [-1, 1]) for (const b of [0, 1]) {
    const v = (d: number) => (b ? H - d : d);
    for (let d = 0; d < 2.6; d += 0.3 * q) for (const lift of [0.35, 0.6]) {
      dot(a * (W / 2 - d), v(0), lift, 0.3 * q, 0.84);
      dot(a * (W / 2), v(d), lift, 0.3 * q, 0.84);
    }
    for (let d = 0.6; d <= 2.6; d += 0.3 * q) { dot(a * (W / 2 - d), v(0.55), 0.6, 0.26 * q, 0.6); dot(a * (W / 2 - 0.55), v(d), 0.6, 0.26 * q, 0.6); }
    circle((u, w, out, cell, tone, hue) => dot(a * (W / 2 - 0.3) + u, v(0.3) + w, out, cell, tone, hue), 0, 0, 0.3, 0.7, 0.24 * q, 0.22 * q, 0.95);
  }
}

/** Two bolts on each side that reach from the posts over the edge of the front. */
function bolts(dot: Dot, q: number) {
  for (const a of [-1, 1]) for (const v of [4.1, H - 4.1]) {
    for (let u = -0.75; u < 1.5; u += 0.28 * q) for (const [dv, out, tone] of [[-0.3, 0.55, 0.5], [0, 0.8, 0.95], [0.3, 0.55, 0.62]]) dot(a * (W / 2 + u), v + dv, out, 0.3 * q, tone);
    for (const dv of [-0.3, 0, 0.3]) dot(a * (W / 2 - 0.85), v + dv, 0.55, 0.26 * q, 0.9, AMBER);
  }
}

/** The middle one of three rails on each side: it comes half as far as the unit, like the rail of a heavy drawer. */
function rails(dot: Dot, q: number) {
  for (const s of [-1, 1]) for (let d = 0.8; d < 16.5; d += 0.36 * q) {
    for (const v of [1.75, 2.35]) dot(s * (W / 2 + 0.2), v, -d, 0.3 * q, 0.8);
    if (Math.round(d / (0.36 * q)) % 4 === 0) dot(s * (W / 2 + 0.2), 2.05, -d, 0.26 * q, 0.5, AMBER);
  }
}

/** The lit opening behind a unit: lamps along the lip, and the row of contacts that it was plugged into. */
function inside(dot: Dot, q: number) {
  const x = W / 2 - 0.8, low = H * 0.56;
  for (let u = -x; u <= x; u += 0.4 * q) for (const [v, tone] of [[H - 0.5, 1], [H - 1.1, 0.7]]) dot(u, v, -0.4, 0.36 * q, tone, AMBER);
  for (const s of [-1, 1]) for (let v = low; v < H - 0.5; v += 0.4 * q) dot(s * x, v, -0.4, 0.34 * q, 0.8, AMBER);
  for (let v = low; v < H - 1.6; v += 0.72 * q) for (let u = -x + 0.8; u < x - 0.6; u += 0.72 * q) dot(u, v, -0.5, 0.3 * q, 0.2 + (0.5 * (v - low)) / (H - low), 0.8);
  for (let u = -6; u <= 6; u += 0.8) for (const v of [low + 1.2, low + 2]) dot(u, v, -0.35, 0.36 * q, 0.95);
}

/** What comes out behind the front: rails, side plates, and cards standing in a row. */
function drawer(dot: Dot, face: Face, q: number) {
  const deep = 17, a = W / 2 - 0.15, high = H * 0.5;
  for (const s of [-1, 1]) {
    for (const [v, tone, step] of [[0, 0.7, 0.4], [high, 0.86, 0.36], [1.5, 0.5, 0.6], [2.6, 0.5, 0.6]]) for (let d = 0.4; d < deep; d += step * q) dot(s * a, v, -d, 0.32 * q, tone);
    /* holes along the side plate, and the wheel that runs in the rail */
    for (let d = 2; d < deep; d += 1.7) for (let v = 3.6; v < high - 0.6; v += 1.1) dot(s * a, v, -d, 0.42 * q, 0.44);
    for (const d of [3, 9.5]) for (let k = 0; k < 10; k++) dot(s * (a + 0.12), 2.05 + Math.sin(k * 0.628) * 0.5, -d + Math.cos(k * 0.628) * 0.5, 0.28 * q, 0.9, AMBER);
    for (let v = 0; v < high; v += 0.42 * q) dot(s * a, v, -deep, 0.3 * q, 0.6);
  }
  /* the cards, each with a cut corner, contacts at the foot and its own traces */
  for (let c = 0; c < 9; c++) {
    const d = 1.9 + c * 1.66, tall = high + 1.6 + rnd(c, face.title.length) * 1.8, wide = a - 1.1, n = Math.round((wide * 2) / (0.42 * q));
    for (let i = 0; i <= n; i++) {
      const u = -wide + (wide * 2 * i) / n;
      dot(u, tall - Math.max(0, u - (wide - 1.4)), -d, 0.32 * q, 0.82);
      if (i % 3 === 0) dot(u, high + 0.05, -d, 0.28 * q, 0.5, i % 9 === 0 ? AMBER : 0);
    }
    for (let v = 0.4; v < tall; v += 0.5 * q) for (const s of [-1, 1]) dot(s * wide, Math.min(v, s > 0 ? tall - 1.4 : tall), -d, 0.28 * q, 0.6);
    for (let k = 0; k < 5; k++) { const from = -wide + 1 + rnd(k, c) * wide * 1.3, long = 1.4 + rnd(k, c + 9) * 4; for (let u = from; u < Math.min(from + long, wide - 1); u += 0.36 * q) dot(u, high + 0.7 + k * 0.42, -d, 0.26 * q, 0.42 + 0.3 * rnd(k, c + 3)); }
  }
  /* the cable that follows it, folded in loops along one side */
  for (let d = 0.6; d < deep; d += 0.16 * q) for (const k of [0, 0.35, 0.7]) dot(-a + 1 + k, high + 0.35 + Math.abs(Math.sin(d * 0.9)) * 0.9, -d, 0.24 * q, 0.6, k ? 0 : 0.8);
}

/** The dark opening a unit stands in. */
function slot(dot: Dot, q: number) {
  edge(dot, W / 2 + 0.55, -0.4, H + 0.4, 0, 0.55 * q, 0.28 * q, 0.42);
  for (const s of [-1, 1]) for (const v of [1.5, 2.6]) for (let out = -0.8; out < 0.8; out += 0.3) dot(s * (W / 2 + 0.3), v, out, 0.28 * q, 0.7, 0.6);
}

/** Between two doors: bolts, a latch, and a small lamp. */
function post(dot: Dot, q: number) {
  for (let v = -0.4; v < H + 0.6; v += 0.5 * q) for (const u of [-1.35, 1.35]) dot(u, v, 0, 0.28 * q, 0.46);
  for (const v of [1.2, H - 1.2]) { circle(dot, 0, v, 0.62, 0.1, 0.34, 0.26 * q, 0.7); dot(0, v, 0.1, 0.34 * q, 0.9); }
  for (let v = 5.4; v < 8.8; v += 0.4 * q) for (const u of [-0.55, 0.55]) dot(u, v, 0.3, 0.28 * q, 0.66);
  for (const v of [5.4, 8.8]) for (let u = -0.55; u <= 0.55; u += 0.36) dot(u, v, 0.3, 0.28 * q, 0.66);
}

/** A place without a project: shut. Six kinds of door, so the wall is not wallpaper. */
function door(dot: Dot, seed: number, q: number) {
  const half = W / 2 - 0.2, kind = (seed * 7 + Math.floor(rnd(seed, 41) * 3)) % 6, c = 0.28 * q, line = (u0: number, v0: number, u1: number, v1: number, out: number, tone: number, hue = 0) => {
    const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / (0.42 * q)));
    for (let i = 0; i <= n; i++) dot(mix(u0, u1, i / n), mix(v0, v1, i / n), out, c, tone, hue);
  };
  edge(dot, half, 0, H, 0, 0.5 * q, 0.3 * q, 0.5);
  edge(dot, half - 0.7, 0.7, H - 0.7, 0, 0.95 * q, 0.26 * q, 0.3);
  /* brushed metal: a fine grid that catches more light towards the top */
  for (let v = 1.3; v < H - 1; v += 0.95 * q) for (let u = -half + 1.3; u < half - 1; u += 0.95 * q) dot(u, v, 0, 0.26 * q, 0.13 + 0.09 * (v / H) + 0.07 * rnd(u * 31 + v, seed));
  /* hinges, a latch, a number of notches, a standby lamp */
  for (const v of [2.6, H - 2.6]) for (let k = -0.8; k <= 0.8; k += 0.4 * q) for (const u of [-half - 0.1, -half + 0.7]) dot(u, v + k, 0.35, c, 0.72);
  for (let u = -3; u <= 3; u += 0.42 * q) dot(u, 1.9, 0.12, c, 0.56);
  if (rnd(seed, 5) > 0.45) dot(half - 1.4, H - 1.5, 0.1, 0.5, 0.9, AMBER); else circle(dot, half - 1.4, H - 1.5, 0.34, 0.1, 0.3, 0.22 * q, 0.5);

  if (kind === 0) for (let v = 4; v < H - 2.4; v += 0.95) { line(-half + 2.4, v, half - 2.4, v, 0.3, 0.6); line(-half + 2.4, v - 0.34, half - 2.4, v - 0.34, 0, 0.26); }
  else if (kind === 1) {
    for (const [r, tone] of [[0.9, 0.9], [2.9, 0.78], [3.35, 0.6], [4.6, 0.42]]) circle(dot, 0, 7.4, r, r > 4 ? 0 : 0.7, 0.36 * q, c, tone);
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3; line(Math.cos(a) * 0.9, 7.4 + Math.sin(a) * 0.9, Math.cos(a) * 3.9, 7.4 + Math.sin(a) * 3.9, 0.7, 0.8); circle(dot, Math.cos(a) * 4.1, 7.4 + Math.sin(a) * 4.1, 0.32, 0.8, 0.3, c, 0.9); }
  } else if (kind === 2) { for (let v = 4.2; v < H - 2; v += 1.15) for (let u = -6.9; u <= 6.9; u += 1.15) circle(dot, u, v, 0.3, 0, 0.42 * q, 0.22 * q, 0.5); edge(dot, 7.9, 3.4, H - 1.9, 0.2, 0.5 * q, c, 0.6); }
  else if (kind === 3) {
    for (const s of [-1, 1]) for (const o of [-0.32, 0.32]) line(-half + 1.6, 7.6 + s * (4.6 + o), half - 1.6, 7.6 - s * (4.6 - o), 0.3, 0.52);
    circle(dot, 0, 7.6, 1.7, 0.4, 0.36 * q, c, 0.8);
    circle(dot, 0, 7.6, 0.7, 0.4, 0.36 * q, c, 0.8, AMBER);
  } else if (kind === 4) {
    edge(dot, 2.9, 4.6, 10.8, 0.25, 0.4 * q, c, 0.66);
    for (let v = 0; v < 4; v++) for (let u = 0; u < 3; u++) { const on = rnd(u + v * 3, seed) > 0.84; edge((a, b, o, cell, t, hue) => dot(a - 1.8 + u * 1.8, b + 5.3 + v * 1.4, o, cell, t, hue), 0.55, 0, 0.85, 0.3, 0.34 * q, 0.22 * q, on ? 0.95 : 0.5, on ? AMBER : 0); }
    for (const s of [-1, 1]) for (let v = 5; v < 11; v += 0.8) line(s * 4.6, v, s * (6.4 + 2 * rnd(v * 9, seed + s)), v, 0, 0.42);
  } else {
    line(-0.22, 0.8, -0.22, H - 0.8, 0.1, 0.62);
    line(0.22, 0.8, 0.22, H - 0.8, 0.1, 0.62);
    for (const s of [-1, 1]) { edge((a, b, o, cell, t) => dot(a + s * 5, b, o, cell, t), 3.5, 4, H - 2, 0.15, 0.5 * q, c, 0.5); line(s * 1.3, 5.6, s * 1.3, 9, 0.6, 0.86); for (let k = 0; k < 3; k++) line(s * 5 - 2.2, 6 + k * 1.7, s * 5 + 2.2, 6 + k * 1.7, 0, 0.36); }
  }
}

type Round = (r: number, y: number, step: number, cell: number, tone: number, kind?: number, hue?: number) => void;

/** What it stands on: steps, vents, and rings of light on the wet floor. */
function base(cloud: Cloud, round: Round, q: number) {
  cylinder(cloud, RIM - 1, FLOOR, -2.8);
  for (const [r, y, tone, step] of [[RIM + 1.4, -2.9, 0.8, 0.46], [RIM + 1.4, -3.7, 0.4, 0.8], [RIM + 3.4, -6.6, 0.62, 0.5], [RIM + 3.4, -7.2, 0.34, 0.8], [RIM + 5.6, FLOOR, 0.66, 0.5]]) round(r, y, step * q, 0.36 * q, tone);
  for (let i = 0; i < 160; i++) if (i % 10 > 1) for (let y = -6.1; y < -4.1; y += 0.5 * q) cloud.add(Math.sin(i * 0.03927) * (RIM + 1.4), y, Math.cos(i * 0.03927) * (RIM + 1.4), 0.3 * q, 0.5, 0, -1, i % 10 === 5 ? 0.8 : 0);
  for (let r = RIM + 12, i = 0; r < 165; r += 8 + i++ * 1.5) round(r, FLOOR, (1.4 + i * 0.35) * q, 0.6, 0.38 * (1 - r / 180), KIND.twinkle);
  for (let t = 0; t < 48; t++) for (let r = RIM + 9; r < 140; r += 3.2 * q) cloud.add(Math.sin(t * 0.1309) * r, FLOOR, Math.cos(t * 0.1309) * r, 0.5, 0.26 * (1 - r / 150));
}

/** The top: the owner's name on a band, and the open shaft inside it. */
function crown(cloud: Cloud, put: (t: number, r: number, y: number, cell: number, tone: number) => void, round: Round, top: number, sign: string, font: string, q: number) {
  cylinder(cloud, RIM - 0.4, top, top + 7.6);
  for (const [r, y, tone, step] of [[RIM, 0, 0.6, 0.5], [RIM, 7.7, 0.86, 0.42], [RIM - 1.1, 8.1, 0.5, 0.6], [RIM - 4.4, 8.1, 0.62, 0.5], [RIM - 4.4, 7.1, 0.3, 0.8]]) round(r, top + y, step * q, 0.36 * q, tone);
  round(RIM - 2.6, top - 0.35, 0.62 * q, 0.38 * q, 0.7, 0, AMBER);
  const across = Math.round(190 / q), up = Math.round(18 / q), s = 56 / across, words = lettering(sign, across, up, font, 1);
  for (let side = 0; side < 3; side++) for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
    const t = words[y * across + x];
    if (t > 0.25) put((side * Math.PI * 2) / 3 + ((x + 0.5) * s - 28) / RIM, RIM, top + 6.6 - (y + 0.5) * s, s * 0.95, 0.25 + 0.7 * t);
  }
}

/** Two masts behind the tower that carry its cables, tied to the crown. */
function gantry(cloud: Cloud, top: number, q: number) {
  const height = top + 15;
  for (const side of [-1, 1]) {
    const a = side * 1.78, at = (du: number, dr: number, y: number): Vec3 => [Math.sin(a) * (RIM + 11 + dr) + Math.cos(a) * du, y, Math.cos(a) * (RIM + 11 + dr) - Math.sin(a) * du];
    for (const du of [-2, 2]) for (const dr of [-2, 2]) cloud.line(at(du, dr, FLOOR), at(du, dr, height), 0.6 * q, 0.34 * q, 0.6);
    for (let y = FLOOR, k = 0; y < height - 3; y += 4, k++) for (const [u0, r0, u1, r1] of [[-2, -2, 2, -2], [2, 2, -2, 2], [-2, 2, -2, -2], [2, -2, 2, 2]]) {
      cloud.line(at(u0, r0, y), at(u1, r1, y), 0.7 * q, 0.28 * q, 0.5);
      cloud.line(at(k % 2 ? u0 : u1, k % 2 ? r0 : r1, y), at(k % 2 ? u1 : u0, k % 2 ? r1 : r0, y + 4), 0.7 * q, 0.26 * q, 0.36);
    }
    for (let i = 0; i < 6; i++) cloud.line(at(-1.2 + i * 0.48, 0, FLOOR), at(-1.2 + i * 0.48, 0, height), 0.42 * q, 0.34 * q, 0.9, KIND.cable, -30 - i - side * 8, i % 3 ? 0 : AMBER);
    /* the arm over the shaft, and cables that hang from it */
    for (const y of [height - 2.2, height]) for (const du of [-1.2, 1.2]) { const p = at(du, 0, y); cloud.line(p, [p[0] * 0.2, y, p[2] * 0.2], 0.6 * q, 0.32 * q, 0.56); }
    for (let i = 1; i < 9; i++) { const k = 1 - i * 0.1, p = at(0, 0, 0); cloud.line([p[0] * k, height - 2.2, p[2] * k], [p[0] * (k - 0.05), height, p[2] * (k - 0.05)], 0.6 * q, 0.26 * q, 0.4); }
    for (let i = 0; i < 4; i++) { const k = 0.86 - i * 0.13, p = at(0, 0, 0), sag = 5 + i; for (let t = 0; t <= 1; t += 0.03 * q) cloud.add(p[0] * mix(1, k, t), height - 2.2 - Math.sin(t * Math.PI) * sag - t * 4, p[2] * mix(1, k, t), 0.3 * q, 0.5, 0, -1, i % 2 ? 0 : 0.7); }
  }
}

/** The lit core: a column of light in a cage. It shows in the gaps between the rings and at the open top. */
function shaft(cloud: Cloud, top: number, q: number) {
  for (let y = -3, n = 0; y < top + 12; y += 0.8 * q, n++) for (let i = 0; i < 56 / q; i++) { const t = ((i + n * 0.618) / (56 / q)) * Math.PI * 2; cloud.add(Math.sin(t) * 12, y, Math.cos(t) * 12, 0.56 * q, 0.5 + 0.4 * rnd(i, n), 0, -1, 0.55); }
  for (let i = 0; i < 18; i++) cloud.line([Math.sin(i * 0.349) * 17, -3, Math.cos(i * 0.349) * 17], [Math.sin(i * 0.349) * 17, top + 9, Math.cos(i * 0.349) * 17], 0.6 * q, 0.36 * q, 0.9, KIND.cable, -60 - i, i % 3 ? 0 : AMBER);
  for (let y = 2; y < top + 9; y += RING / 3) for (let i = 0; i < 130 / q; i++) { const t = (i / (130 / q)) * Math.PI * 2; cloud.add(Math.sin(t) * 17, y, Math.cos(t) * 17, 0.34 * q, 0.6); }
  /* light that escapes at the top */
  for (let i = 0; i < 700 / q; i++) { const t = rnd(i) * 7, h = rnd(i, 3) ** 2, r = 3 + (9 + h * 14) * rnd(i, 2) ** 0.6; cloud.add(Math.sin(t) * r, top + 9 + h * 46, Math.cos(t) * r, 0.4, 0.55 * (1 - h) * rnd(i, 4) + 0.06, KIND.dust, -1, 0.4); }
}

/** More of the store, far behind in the haze, and dust in the air. */
function far(cloud: Cloud, q: number) {
  for (let c = -24; c <= 24; c++) {
    const t = Math.PI + c * 0.066, r = 178, x = Math.sin(t) * r, z = Math.cos(t) * r;
    cloud.line([x, FLOOR, z], [x, 150, z], 3.4 * q, 0.9, 0.3);
    for (let y = 2; y < 150; y += 8) {
      const lit = rnd(c + 40, y);
      for (let d = 0.16; d < 0.9; d += 0.09) cloud.add(Math.sin(t + d * 0.066) * r, y, Math.cos(t + d * 0.066) * r, 0.9, 0.2);
      if (lit > 0.9) for (const d of [0.4, 0.5, 0.6]) cloud.add(Math.sin(t + d * 0.066) * r, y + 3.4, Math.cos(t + d * 0.066) * r, 0.9, 0.62, lit > 0.95 ? KIND.twinkle : 0, -1, 0.9);
    }
  }
  for (let i = 0; i < 900 / q; i++) cloud.add((rnd(i) - 0.5) * 230, FLOOR + rnd(i, 2) * 120, (rnd(i, 3) - 0.35) * 170, 0.3 + rnd(i, 6) * 0.2, 0.08 + clamp(rnd(i, 4), 0, 1) ** 3 * 0.4, KIND.dust);
}
