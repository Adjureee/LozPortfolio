/** Every scene is a cloud of light points. A point is 8 numbers: x y z cell | tone kind id hue. */
export const STRIDE = 8;

/**
 * How a point moves. The shader reads the number. `ring` and `ball` take one number for each ring of the vault.
 * `lit`, `door`, `card` and `slide` follow the unit in the id of the point, `mover` and the two legs the three units from there on.
 * A `plate` hangs behind the door in its id, and swings.
 * A `screen` light belongs to the screen in its id, and its fraction says when it comes on (see `turnOf`). A `mirror` light is what the wet road gives back of it.
 * A `letter` is one light of a message, and its id says which: it stands where the point is, on a page over the open hand, unless it is on its way.
 * A `strap` point is given as how far across it is and how far down, 0 to 1. A `logo` point is counted from the middle of its logo.
 */
export const KIND = { still: 0, rain: 1, water: 2, twinkle: 3, lit: 4, dust: 5, card: 6, cable: 7, brick: 8, ripple: 9, ring: 10, ball: 22, door: 34, mover: 35, left: 36, right: 37, slide: 38, plate: 39, layer: 40, screen: 56, mirror: 57, strap: 60, logo: 61, letter: 62 };

/** The id of a light of a screen that comes on in its turn, 0 to 1. */
export const turnOf = (screen: number, turn: number) => screen + clamp(turn, 0, 1) * 0.24;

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
  write(spin: Float32Array, units: Float32Array, eye: Eye): void;
  /** How bright everything is that does not move with them, and how far in front of the target the part stands that is looked at. */
  readonly others?: number;
  readonly front?: number;
}
/** What a moving part may know of the one who looks at it: the camera, the free part of the window, the pointer, and how far the layers are apart. */
export type Eye = {
  readonly cam: { t: Vec3; dist: number; yaw: number; pitch: number; f: number; aspect: number };
  readonly free: { x: number; y: number; w: number; h: number }; readonly width: number; readonly height: number;
  readonly pointer: { x: number; y: number; over: boolean }; readonly look: { open: number };
  /** The line of sight through a point of the screen: where it starts and where it goes. */
  ray(x: number, y: number): [from: Vec3, to: Vec3];
};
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
  /** For lights that each go their own way: how far each one is, see engine/letters.ts. */
  ways?: Float32Array;
  /** The camera of a scene one can walk through. `dist` is how far it stands from something as big as w and h that has to fit. */
  walk?: { view: () => View; dist: number };
  /** A flat picture of this size stands at z = 0, so the real photo can be laid over it. */
  plane?: [w: number, h: number];
};

export class Cloud {
  data = new Float32Array(STRIDE * 32768);
  count = 0;
  /** Boxes that hide what is behind them: min xyz, how it moves, max xyz, angle (or its turn in the history). How: 0 stands, and may have a turn in the history, -1 stands, -2 - n slides with unit n, -100 - n is door n, -200 - n moves with mover n, -300 - n is on layer n. */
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

  solid(min: Vec3, max: Vec3, how = 0, turn = 0) {
    this.solids.push(...min, how, ...max, turn);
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

/** A drawing that can be interrupted wherever it yields. */
export type Drawing<T> = Generator<undefined, T>;

/** Draws a scene, and draws it again a little coarser until it fits in `most` lights. `q` is 1 at full detail. */
export function* fitted<T extends { scene: Scene }>(most: number, draw: (q: number) => Drawing<T>, q = 1): Drawing<T> {
  let made = yield* draw(q);
  for (let i = 0; i < 5 && made.scene.cloud.count > most; i++) made = yield* draw((q *= (made.scene.cloud.count / most) ** 0.75 * 1.02));
  return made;
}

/** Draws for about half a frame at a time and rests in between, so that nothing else on the page has to wait for all of it. */
export async function unhurried<T>(drawing: Drawing<T>, rest: () => Promise<unknown> = () => new Promise(requestAnimationFrame)): Promise<T> {
  await rest();
  let since = performance.now(), part = drawing.next();
  while (!part.done) {
    if (performance.now() - since > 9) { await rest(); since = performance.now(); }
    part = drawing.next();
  }
  await rest();
  return part.value;
}
