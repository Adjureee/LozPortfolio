import type { Eye, Moves, Vec3 } from "./cloud";

/** A folder of an opened project: half as wide and half as deep as its board, and the height it hangs at. */
export type Tray = { x: number; z: number; y: number };

/** How many boards there is room for in what the graphics card is told. */
export const TRAYS = 10;
/** How far the board in front stands up towards the viewer, and how long it is on its way. */
const TILT = 1.13, SECONDS = 0.85;
/** The tallest block, which has to fit above the board. */
const TALL = 6.4;

const smooth = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same turn, the short way round. */
const short = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/**
 * The boards of an opened project. One of them can be lifted out: it slides towards the viewer, clear of the others,
 * and stands up in front of the camera, wherever that is. Everything else goes dim.
 */
export class Lifts implements Moves {
  readonly trays: Tray[];
  /** How far each board is out: 0 hangs in its place, 1 stands in front. */
  readonly up: number[];
  /** For each board the three rows that bring a point of it to where it is now. */
  readonly at: Float64Array[];
  others = 1;
  front = 0;
  private lifted = -1;
  private lean = [0, 0];
  private want = [0, 0];

  constructor(trays: Tray[]) {
    this.trays = trays;
    this.up = trays.map(() => 0);
    this.at = trays.map(() => Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0));
  }

  /** Lifts one out, and puts back the one that is out. Null only puts back. */
  lift(tray: number | null) { this.lifted = tray ?? -1; }

  step(dt: number, still: boolean) {
    this.up.forEach((v, i) => { const to = i === this.lifted ? 1 : 0; this.up[i] = still ? to : v + Math.max(-dt / SECONDS, Math.min(dt / SECONDS, to - v)); });
    this.others = 1 - 0.58 * smooth(Math.max(0, ...this.up));
    for (const i of [0, 1]) this.lean[i] = still ? 0 : mix(this.lean[i], this.want[i], 1 - Math.exp(-5 * dt));
  }

  write(spin: Float32Array, units: Float32Array, eye: Eye) {
    const { free, pointer } = eye;
    /* the board in front follows the pointer a little, like something that is held */
    this.want = pointer.over ? [(pointer.x * eye.width - free.x) / free.w - 0.5, (pointer.y * eye.height - free.y) / free.h - 0.5].map((v) => Math.max(-0.5, Math.min(0.5, v))) : [0, 0];
    this.front = 0;
    for (let i = 0; i < Math.min(TRAYS, this.trays.length); i++) {
      this.pose(i, eye);
      units.set(this.at[i], i * 12);
      spin[i] = mix(this.others, 1, smooth(this.up[i]));
    }
  }

  private pose(i: number, eye: Eye) {
    const { x: X, z: Z, y } = this.trays[i], u = this.up[i], m = this.at[i], { cam } = eye, lift = i * eye.look.open;
    if (u <= 0) { m.set([1, 0, 0, 0, 0, 1, 0, lift, 0, 0, 1, 0]); return; }
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), out = smooth(u / 0.6), turn = smooth((u - 0.25) / 0.75);
    /* its middle as the camera sees it: first out of the stack along the ground, then to the middle of the free space */
    const [rx, ry, rz] = [-cam.t[0], y + lift - cam.t[1], -cam.t[2]], back = rz * cy - rx * sy;
    const clear = 1.7 * Math.max(...this.trays.map((t) => t.x * Math.abs(sy) + t.z * Math.abs(cy))) * out, near = back + clear;
    const tilt = mix(cam.pitch, TILT + this.lean[1] * 0.12, turn), yaw = short(cam.yaw) * (1 - turn) + this.lean[0] * 0.24 * turn;
    const wide = (X * cam.f) / cam.aspect / (0.9 * (eye.free.w / eye.width)), high = ((Z * Math.sin(TILT) + (TALL / 2) * Math.cos(TILT)) * cam.f) / (0.84 * (eye.free.h / eye.height));
    /* small folders do not come so close that nothing but dots is left */
    const depth = Math.max(Math.max(wide, high) + Z * Math.cos(TILT), 0.42 * cam.dist);
    const middle: Vec3 = [mix(rx * cy + rz * sy, 0, turn), mix(ry * cp - near * sp, (-TALL / 2) * Math.cos(TILT), turn), mix(ry * sp + near * cp, cam.dist - depth, turn)];
    /* the lens follows it from the start */
    if (smooth(u / 0.3) * Math.abs(middle[2]) > Math.abs(this.front)) this.front = middle[2] * smooth(u / 0.3);

    /* the same for a direction on the board, and back from the camera into the scene */
    const c = Math.cos(yaw), s = Math.sin(yaw), e = Math.cos(tilt), d = Math.sin(tilt);
    const toScene = ([a, b, w]: Vec3): Vec3 => { const yy = b * cp + w * sp, zz = w * cp - b * sp; return [a * cy - zz * sy, yy, zz * cy + a * sy]; };
    const right = toScene([c, s * d, -s * e]), up = toScene([0, e, d]), ahead = toScene([s, -c * d, c * e]), mid = toScene(middle);
    for (let k = 0; k < 3; k++) m.set([right[k], up[k], ahead[k], mid[k] + cam.t[k] - up[k] * y], k * 4);
  }

  /** Where a point of a board is now. */
  place(tray: number, [x, y, z]: Vec3): Vec3 {
    const m = this.at[tray];
    return [0, 4, 8].map((r) => m[r] * x + m[r + 1] * y + m[r + 2] * z + m[r + 3]) as Vec3;
  }
  /** A line of sight as the board sees it, as if it had never moved. */
  local(tray: number, [from, to]: [Vec3, Vec3]): [Vec3, Vec3] {
    const m = this.at[tray], f = from.map((v, k) => v - m[k * 4 + 3]), back = (v: number[]) => [0, 1, 2].map((k) => m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2]) as Vec3;
    return [back(f), back(to)];
  }
}
