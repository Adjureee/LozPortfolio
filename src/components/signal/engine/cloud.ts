/** Every scene is a cloud of light points. A point is 8 numbers: x y z cell | tone kind id hue. */
export const STRIDE = 8;

/**
 * How a point moves. The shader reads the number. `ring` and `ball` take one number for each ring of the vault.
 * `lit`, `door`, `card` and `slide` follow the unit in the id of the point, `mover` and the two legs the three units from there on.
 */
export const KIND = { still: 0, rain: 1, water: 2, twinkle: 3, lit: 4, dust: 5, card: 6, cable: 7, brick: 8, ripple: 9, ring: 10, ball: 22, door: 34, mover: 35, left: 36, right: 37, slide: 38, layer: 40 };

/** Where the ids of commits start: files are 0 and up, the owner's commits here, the team's after them. */
export const MINE = 2000;
export const TEAM = 5000;

export type Vec3 = [number, number, number];
export type Colour = [r: number, g: number, b: number];

/** The same number for the same input, so a scene looks the same on every visit. */
export const rnd = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Eases towards a value at the same speed at any frame rate. */
export const damp = (a: number, b: number, speed: number, dt: number) => mix(a, b, 1 - Math.exp(-speed * dt));

/** A colour squeezed into one number, so a point can carry it. 0 is none, up to 1.5 is an amount of amber. */
export const pack = ([r, g, b]: Colour) => 2 + Math.round(clamp(r, 0, 1) * 63) * 4096 + Math.round(clamp(g, 0, 1) * 63) * 64 + Math.round(clamp(b, 0, 1) * 63);
export const AMBER = 1;
/** Which way a point faces, in the place of its colour. Only a lamp uses it. */
export const facing = (x: number, y: number) => -1 - Math.round((clamp(x, -1, 1) + 1) * 31.5) * 64 - Math.round((clamp(y, -1, 1) + 1) * 31.5);

/** The moving parts of a scene. They keep their own time and write where everything is into the numbers the shader reads. */
export interface Moves {
  /** `here` is false while the picture is still being put together. */
  step(dt: number, still: boolean, here?: boolean): void;
  write(spin: Float32Array, units: Float32Array): void;
}
/** Where a camera stands that moves by itself, and how far the picture follows the pointer there. */
export type View = { target: Vec3; yaw: number; pitch: number; dist: number; sway: number };

export type Scene = {
  key: string;
  /** Scenes with the same word here are versions of one picture: one turns into the other quickly, and stays as it was turned by hand. */
  like?: string;
  cloud: Cloud;
  /** The room the subject needs, in scene units. */
  w: number;
  h: number;
  /** How much taller it gets when it is pulled apart. */
  taller?: number;
  target: Vec3;
  yaw: number;
  pitch: number;
  /** 0: the change spreads from where it was asked for. 1: it climbs from the ground. */
  mode: 0 | 1;
  glow: number;
  /** How far the picture follows the pointer. */
  sway: number;
  /** The pointer is a lamp. */
  lamp?: boolean;
  /** Can be turned by hand: all the way round, or this far to each side. */
  orbit?: true | number;
  /** Out of focus blur away from the subject. */
  blur?: number;
  /** How far in front of the target the subject stands, which is what the lens is focused on. */
  front?: number;
  fog?: number;
  /** The parts of this scene that move. */
  moves?: Moves;
  /** The camera of a scene one can walk through. `dist` is how far it stands from something as big as w and h that has to fit. */
  walk?: { view: () => View; dist: number };
  /** A flat picture of this size stands at z = 0, so the real photo can be laid over it. */
  plane?: [w: number, h: number];
};

export class Cloud {
  data = new Float32Array(STRIDE * 32768);
  count = 0;
  /** Boxes that hide what is behind them: min xyz, how it moves, max xyz, angle (or, on a layer, its turn in the history). How: 0 and up is a layer, -1 stands, -2 - n slides with unit n, -100 - n is door n, -200 - n moves with mover n. */
  solids: number[] = [];

  add(x: number, y: number, z: number, cell: number, tone: number, kind = 0, id = -1, hue = 0) {
    const at = this.count * STRIDE;
    if (at === this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    const d = this.data;
    d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = cell;
    d[at + 4] = tone; d[at + 5] = kind; d[at + 6] = id; d[at + 7] = hue;
    this.count++;
  }

  line(p: Vec3, q: Vec3, step: number, cell: number, tone: number, kind = 0, id = -1, hue = 0) {
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      this.add(mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k), cell, tone, kind, id, hue);
    }
  }

  solid(min: Vec3, max: Vec3, layer = 0, turn = 0) {
    this.solids.push(...min, layer, ...max, turn);
  }

  /** A box that turns on a hinge, or drives and walks. */
  part(min: Vec3, max: Vec3, kind: typeof KIND.door | typeof KIND.mover, unit: number) {
    this.solids.push(...min, (kind === KIND.door ? -100 : -200) - unit, ...max, 0);
  }

  /** A box in a round thing: x runs along the rim, z outwards at this angle. */
  slab(min: Vec3, max: Vec3, angle: number, unit = -1) {
    this.solids.push(...min, unit < 0 ? -1 : -2 - unit, ...max, angle);
  }
}

/** Builds a scene, and builds it again a little coarser until it fits in `most` lights. `q` is 1 at full detail. */
export function fitted<T extends { scene: Scene }>(most: number, build: (q: number) => T, q = 1): T {
  let made = build(q);
  for (let i = 0; i < 5 && made.scene.cloud.count > most; i++) made = build((q *= (made.scene.cloud.count / most) ** 0.75 * 1.02));
  return made;
}
