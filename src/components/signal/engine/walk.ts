/* The way down the street: where the camera, the walker and the car are. No drawing here. */
import { clamp, damp, type Moves, type Vec3, type View } from "./cloud";

/** The street: the fronts of the houses, the kerb, and the distance from one board to the next. */
export const EDGE = 44, KERB = 25, GAP = 80;
/** A board: how wide it is, how it turns towards the road, how far from the middle it hangs, and the height of its middle. */
export const BOARD = 44, LEAN = 0.3, ASIDE = 22.5, HIGH = 36;
/** How far in front of a board the camera stands. The lens is chosen so that the board fills the screen from here. */
export const STAND = 52;
/** More boards than this go into another street, so that each can be drawn finely. */
export const LONG = 3;
/** What a board is called when it is pointed at, and the pair of numbers that says how far it is switched on. The numbers before it belong to what moves. */
export const SCREEN = 8;
/** The numbers of what drives and walks: three pairs each, for the place, the turn and the step. */
export const CAR = 0, WALKER = 3;
/** Someone who walks stays this far ahead of the camera. */
const AHEAD = 48;
const PACE = 19, DRIVE = 62, WAIT = 9;
/** How far one can look to each side of the street, up, and down on the road. */
export const SIDE = 1.05, UP = 0.72, DOWN = 0.42;
/** A screen switches on when one is this near to its stop, off again a little further away, and takes this many seconds for it. */
const NEAR = 0.66, LEFT = 0.9, WAKE = 1.2, SLEEP = 0.5;

/** Boards hang left and right in turn, the first one on the right, away from the text. */
export const sideOf = (board: number) => (board % 2 ? -1 : 1);
/** The middle of a board, and the turn that shows it straight. */
export const placeOf = (board: number): { at: Vec3; turn: number } => ({ at: [sideOf(board) * ASIDE, HIGH, -46 - board * GAP], turn: -sideOf(board) * LEAN });

type Knot = { eye: Vec3; to: Vec3; sway: number };

const curve = (a: number, b: number, c: number, d: number, k: number) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));

export class Walk implements Moves {
  readonly boards: number;
  /** Where the camera is and where it is going: 0 is the whole street, then one for each board. */
  at = 0;
  goal = 0;
  /** How far each screen is switched on, 0 to 1. */
  readonly power: number[];
  private on: boolean[];
  /** How far the head is turned away from where the walk looks. It stays so until one walks on, unless a hand still holds it. */
  readonly look = { yaw: 0, pitch: 0 };
  private spin = { yaw: 0, pitch: 0 };
  private held = false;
  private ahead = true;
  readonly walker = { x: 9, z: -16, turn: 0, step: 0, stride: 0 };
  car = 0;
  private last = 0;
  private speed = 0;
  private quiet = 0;
  private clock = WAIT - 2.5;
  private knots: Knot[] = [];

  constructor(boards: number) {
    this.boards = boards;
    this.power = Array(boards).fill(0);
    this.on = Array(boards).fill(false);
    this.car = this.end;
    this.knots.push({ eye: [2, 20, 62], to: [5, 28, -50], sway: 0.7 });
    for (let k = 0; k < boards; k++) {
      const { at: [x, y, z], turn } = placeOf(k), side = sideOf(k), eye: Vec3 = [x + Math.sin(turn) * STAND, y, z + Math.cos(turn) * STAND];
      /* on the way to a board the camera goes down to the road and round the board before */
      if (k === 0) this.knots.push({ eye: [side * 1, 25, 34], to: [side * 9, 31, z], sway: 0.5 });
      else this.knots.push({ eye: [side * 10, 14, z + GAP + 12], to: [side * 9, 29, z], sway: 0.3 });
      this.knots.push({ eye, to: [x, y, z], sway: 0.12 });
    }
  }

  /** Where the street ends and the water begins. */
  get end() { return -46 - Math.max(0, this.boards - 1) * GAP - 118; }

  go(stop: number) {
    this.goal = this.last = Math.max(0, Math.min(this.boards, Math.round(stop)));
    this.quiet = 1;
    this.ahead = true;
  }

  /* ── looking around ── */
  hold() { this.held = true; this.ahead = false; this.spin.yaw = this.spin.pitch = 0; }
  /** Turns the head by this much, in `dt` seconds. */
  turn(yaw: number, pitch: number, dt: number) {
    const { look, spin } = this, was = { ...look }, k = Math.max(dt, 0.004);
    this.ahead = false;
    look.yaw += yaw;
    look.pitch += pitch;
    this.within();
    spin.yaw += ((look.yaw - was.yaw) / k - spin.yaw) * 0.5;
    spin.pitch += ((look.pitch - was.pitch) / k - spin.pitch) * 0.5;
  }
  let() { this.held = false; }
  private within() {
    const { yaw, pitch } = this.way(), l = this.look;
    l.yaw = clamp(l.yaw, -SIDE - yaw, SIDE - yaw);
    l.pitch = clamp(l.pitch, -UP - pitch, DOWN - pitch);
  }
  /** Walks on by hand. False when there is nowhere further to go that way. */
  scroll(by: number): boolean {
    if ((by > 0 && this.goal >= this.boards) || (by < 0 && this.goal <= 0)) return Math.abs(this.at - this.goal) > 0.012; // first arrive, then leave
    this.goal = Math.max(0, Math.min(this.boards, this.goal + by));
    this.quiet = 0;
    this.ahead = true;
    return true;
  }
  /** The board the camera stands in front of, or -1 on the way and at the start. */
  get stop() { const near = Math.round(this.at); return near > 0 && Math.abs(this.at - near) < 0.012 && this.goal === near ? near - 1 : -1; }

  step(dt: number, still: boolean, here = true) {
    /* a hand that lets go between two boards is taken on to the next one that way */
    this.quiet += dt;
    if (this.quiet > 0.3 && this.goal !== this.last) {
      const by = this.goal - this.last;
      this.goal = Math.abs(by) < 0.12 ? this.last : by > 0 ? Math.ceil(this.goal - 0.12) : Math.floor(this.goal + 0.12);
      this.last = this.goal;
    }
    const w = this.walker, to = this.stand(this.goal);
    const { look, spin } = this;
    if (still) {
      this.at = this.goal;
      if (this.ahead) look.yaw = look.pitch = 0;
      spin.yaw = spin.pitch = 0;
      this.within();
      this.switch(0, here, true);
      this.speed = 0;
      Object.assign(w, { x: to[0], z: to[1], turn: 0, stride: 0 });
      this.car = 8;
      return;
    }
    this.speed += ((this.goal - this.at) * 9.6 - this.speed * 6.2) * dt;
    this.at += this.speed * dt;

    /* a head that was let go of turns on a little, and whoever walks on looks ahead again */
    if (!this.held) for (const way of ["yaw", "pitch"] as const) {
      look[way] = damp(look[way] + spin[way] * dt, 0, this.ahead ? 3.4 : 0, dt);
      spin[way] = damp(spin[way], 0, this.ahead ? 12 : 4.5, dt);
    }
    this.within();
    this.switch(dt, here, false);

    /* the walker goes at a walking pace, hurries when left far behind, and is never overtaken */
    const dx = to[0] - w.x, dz = to[1] - w.z, far = Math.hypot(dx, dz), go = Math.min(far * 1.6, Math.max(PACE, far / 4)) * dt, z0 = w.z;
    if (far > 0.01) { w.x += (dx / far) * Math.min(go, far); w.z += (dz / far) * Math.min(go, far); }
    w.z = Math.min(w.z, this.eye()[2] - AHEAD);
    const pace = Math.min(Math.abs(w.z - z0) / Math.max(dt, 1e-4), PACE * 1.4), back = far > 2 && dz > 2;
    w.step = (w.step + pace * 0.42 * dt) % (Math.PI * 2);
    w.stride += (Math.min(1, pace / PACE) * 0.56 - w.stride) * (1 - Math.exp(-9 * dt));
    w.turn += ((back ? Math.PI : 0) - w.turn) * (1 - Math.exp(-5 * dt));

    /* one car at a time comes up the other lane */
    if (here) this.clock += dt;
    if (this.clock > WAIT) {
      this.car += DRIVE * dt;
      if (this.car > 110) { this.car = this.end; this.clock = 0; }
    }
  }

  /** Switches the screens on that are near, and those off that are left behind on the way back. */
  private switch(dt: number, here: boolean, still: boolean) {
    this.power.forEach((v, k) => {
      const away = k + 1 - this.at;
      if (here) this.on[k] = k === 0 || away < (this.on[k] ? LEFT : NEAR);
      this.power[k] = still ? Number(this.on[k]) : clamp(v + (this.on[k] ? dt / WAKE : -dt / SLEEP), 0, 1);
    });
  }

  /** Where someone stands who looks at the same board: under it, a little further on. */
  private stand(stop: number): [number, number] {
    if (stop < 1) return [9, -16];
    const k = Math.round(stop) - 1, { at: [, , z] } = placeOf(k);
    return [sideOf(k) * 13, z - 24];
  }

  private knot(at: number): { eye: Vec3; to: Vec3; sway: number } {
    const s = Math.max(0, Math.min(this.knots.length - 1, at * 2)), i = Math.min(Math.floor(s), Math.max(0, this.knots.length - 2)), f = s - i, of = (n: number) => this.knots[Math.max(0, Math.min(this.knots.length - 1, n))];
    const [a, b, c, d] = [of(i - 1), of(i), of(i + 1), of(i + 2)], three = (p: "eye" | "to") => [0, 1, 2].map((n) => curve(a[p][n], b[p][n], c[p][n], d[p][n], f)) as Vec3;
    return { eye: three("eye"), to: three("to"), sway: b.sway + (c.sway - b.sway) * f };
  }
  /** Where the camera is right now. */
  eye(): Vec3 { return this.knot(this.at).eye; }

  /** Which way the walk looks by itself. */
  private way() {
    const { eye, to, sway } = this.knot(this.at), x = eye[0] - to[0], y = eye[1] - to[1], z = eye[2] - to[2], flat = Math.hypot(x, z);
    return { eye, yaw: -Math.atan2(x, z), pitch: Math.atan2(y, flat), dist: Math.hypot(flat, y), sway };
  }
  /** What the lens is focused on: what is ahead, or the houses at the side for someone who turned to them. */
  get front() {
    const { eye, yaw, dist } = this.way(), to = yaw + this.look.yaw, side = Math.abs(Math.sin(to));
    return Math.max(0, dist - (EDGE - Math.sign(to) * eye[0]) / Math.max(side, 0.01)) * clamp((Math.abs(this.look.yaw) - 0.12) * 5, 0, 1);
  }
  /** The head turns, the feet stay: what is looked at moves round the eye. */
  view(): View {
    const w = this.way(), yaw = w.yaw + this.look.yaw, pitch = w.pitch + this.look.pitch, flat = w.dist * Math.cos(pitch);
    return { target: [w.eye[0] + flat * Math.sin(yaw), w.eye[1] - w.dist * Math.sin(pitch), w.eye[2] - flat * Math.cos(yaw)], yaw, pitch, dist: w.dist, sway: w.sway };
  }

  write(_: Float32Array, units: Float32Array) {
    const w = this.walker;
    units.set([-12.5, this.car, 0, 0, 0, 0], CAR * 2);
    units.set([w.x, w.z, w.turn, w.step, w.stride, 0], WALKER * 2);
    for (let k = 0; k < Math.min(this.boards, LONG); k++) units[(SCREEN + k) * 2] = this.power[k];
  }
}

/** The CSS matrix that lays a w by h picture over four points of the screen: top left, top right, bottom right, bottom left. */
export function warp(w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: [number, number][]): number[] {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det, i = (dx1 * dy3 - dx3 * dy1) / det;
  return [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + i * x3) / h, (y3 - y0 + i * y3) / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1];
}
