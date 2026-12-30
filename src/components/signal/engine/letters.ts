/* The letters of a message as a page of lights that floats over the open hand. It is told how many there are, never what they say. No drawing here. */
import { clamp, damp, type Eye, type Moves, type Vec3 } from "./cloud";

/** As many as the form takes: a name of 100, an address of 254 and a message of 500. */
export const MOST = 854;
/** The lights as a small picture, one number in each place, which is how the graphics card is given them. */
export const ACROSS = 64, DOWN = Math.ceil(MOST / ACROSS);
/** The middle of the page, over the palm. So many letters are in a row, so far apart, and so far under it is the next. */
export const CUP: Vec3 = [-14.4, -15.6, 36], ROW = 40;
const APART = 0.84, UNDER = 1.72;
/** Seconds that a letter is on its way into the hand, back out of it when it is deleted, and off when it was sent. */
export const COME = 0.85, BACK = 0.32, OFF = 2;
/** At least so many set out in a second. The last one of a message that was sent leaves so long after the first. */
const PACE = 26, SPREAD = 1.3, EACH = 0.03;
/** How dark the hand gets when only the letters light it. It takes a line of them to get there, the first one goes half way. */
export const DARK = 0.44;

/** Where a letter stands beside the middle, on a page that begins there. The page is lifted by half its height. */
export const seat = (i: number): [x: number, y: number] => [((i % ROW) - (ROW - 1) / 2) * APART, -Math.floor(i / ROW) * UNDER];

/**
 * Each letter in the form is one light. It comes out of its field to its place on the page, and goes back when it is deleted.
 * Only `send` makes them fly off, in the order they were written.
 */
export class Letters implements Moves {
  /** Where each light is on its way: 0 in the form, 1 in the hand, 2 gone. */
  readonly ways = new Float32Array(ACROSS * DOWN);
  others = 1;
  /** The eye goes to the page as soon as there is one. */
  front = 0;
  /** How many letters stand in the form. */
  count = 0;
  /** Seconds until each light that was sent sets out, or -1 when it was not sent. */
  private leave = new Float32Array(MOST).fill(-1);
  /** How many are let out of the form so far, so that a pasted text comes as a stream. */
  private out = 0;
  private power = 0;
  private dark = 0;
  private close = 0;
  /** Half the height of the page. */
  private tall = 0;
  private waiting = false;
  /** Where the letters come from: on the screen, and from there in the scene. */
  private from: [number, number] | null = null;
  private want: Vec3 | null = null;
  private door: Vec3 | null = null;

  /** So many letters stand in the form now. `from` is the place on the screen where the last one was written. */
  type(letters: number, from?: [x: number, y: number]) {
    this.count = clamp(Math.floor(letters) || 0, 0, MOST);
    if (from) this.from = from;
  }

  /** The message is on its way and nobody has answered yet: the lights draw together. */
  hold(on: boolean) { this.waiting = on; }

  /** The server has the message. Its letters fly off from the hand, and the form is empty. */
  send() {
    const sent: number[] = [];
    for (let i = 0; i < this.count; i++) if (this.leave[i] < 0 && this.ways[i] > 0) sent.push(i);
    sent.forEach((i, k) => { this.leave[i] = k * Math.min(EACH, SPREAD / sent.length); });
    this.count = this.out = 0;
    this.waiting = false;
  }

  step(dt: number, still: boolean) {
    const { ways, leave, count } = this, gap = count - this.out, go = Math.max(PACE, Math.abs(gap) * 3.6) * dt;
    this.out = still || Math.abs(gap) <= go ? count : this.out + Math.sign(gap) * go;
    let held = 0, last = 0;
    for (let i = 0; i < MOST; i++) {
      if (leave[i] >= 0) {
        /* one that was sent before it had arrived still comes in, and leaves from the hand */
        if (still) ways[i] = 2;
        else if (ways[i] < 1) ways[i] = Math.min(1, ways[i] + dt / COME);
        else if (leave[i] > 0) leave[i] = Math.max(0, leave[i] - dt);
        else ways[i] = Math.min(2, ways[i] + dt / OFF);
        if (ways[i] === 2) { ways[i] = 0; leave[i] = -1; }
      } else ways[i] = still ? Number(i < count) : i < this.out ? Math.min(1, ways[i] + dt / COME) : Math.max(0, ways[i] - dt / BACK);
      const here = ways[i] <= 1 ? ways[i] ** 3 : Math.max(0, 1 - (ways[i] - 1) * 3.2);
      held += here;
      if (here > 0.5) last = i + 1;
    }
    const ease = (v: number, to: number, speed: number) => (still ? to : damp(v, to, speed, dt));
    this.dark = ease(this.dark, Math.min(1, held) * Math.min(1, 0.5 + held / 80), held > 0.5 ? 3.4 : 1.8);
    this.power = ease(this.power, held ? 0.38 + 0.62 * (1 - Math.exp(-held / 150)) : 0, 5);
    if (last) this.tall = ease(this.tall, (Math.floor((last - 1) / ROW) * UNDER) / 2, 5);
    this.close = ease(this.close, Number(this.waiting), 5);
    this.others = 1 - (1 - DARK) * this.dark;
    this.front = 24 * Math.min(1, this.dark * 2);
    /* the first one starts right there, and on the way from field to field it glides */
    if (this.want) { const { want, door } = this; this.door = door ? door.map((v, i) => ease(v, want[i], 14)) as Vec3 : [...want]; }
  }

  write(_spin: Float32Array, units: Float32Array, eye: Eye) {
    if (this.from) {
      const [at, way] = eye.ray(...this.from), k = (CUP[2] - at[2]) / way[2];
      this.want = [at[0] + way[0] * k, at[1] + way[1] * k, CUP[2]];
    }
    units.set([this.dark, this.power, this.close, this.tall, ...(this.door ?? this.want ?? [-70, -30, CUP[2]]), 0]);
  }
}
