/* The moving parts of the lockers: doors that a hand can swing, and a card on a reel that is pulled through the reader and opens them. No drawing here. */
import { clamp, mix, type Moves, type Vec3 } from "./cloud";

/** How far a door stands open, in radians, how far when it is only pointed at, and how far a hand can push it. */
export const OPEN = 1.92, WIDEST = 2.12;
const AJAR = 0.17;
/** From here on a door that is let go of stays open. */
export const ENOUGH = 0.8;
/** Doors that can move one by one. More of them are still drawn, but stay shut. */
export const DOORS = 20;
/** Where their numbers are: a pair for each door, a pair for the plate that hangs behind it, and then three layers: the light that runs to a door, the cord, the card. */
export const PLATES = DOORS, SPARK = 7, CORD = 8, CARD = 9;
/** The card counts as read this far down. It has to go back up before it can be read again. */
export const READ = 0.8;
const AGAIN = 0.3;
/** Seconds that the card takes when it goes by itself, and the light on its way to the door. */
const DOWN = 0.36, RUN = 0.34, FADE = 0.45;

/** Where things are: the reel, how long the cord is when the card hangs still, how far the card can be pulled down, the light in the reader beside the card, how high the cable runs over the doors, their lamps, and how high their plates hang. */
export type Parts = { reel: Vec3; cord: number; travel: number; slot: number; rail: number; lamps: Vec3[]; hooks: number[] };
const NONE: Parts = { reel: [0, 44, 2], cord: 6, travel: 18, slot: -4, rail: 48, lamps: [], hooks: [] };

const ease = (k: number) => k * k * (3 - 2 * k);
/** A point on a line through some points, 0 to 1. */
export function along(line: Vec3[], k: number): Vec3 {
  const long = line.slice(1).map((p, i) => Math.hypot(...p.map((v, a) => v - line[i][a])));
  let left = clamp(k, 0, 1) * long.reduce((a, b) => a + b, 0);
  for (let i = 0; i < long.length; i++) { if (left <= long[i] && long[i] > 0) return line[i].map((v, a) => mix(v, line[i + 1][a], left / long[i])) as Vec3; left -= long[i]; }
  return line[line.length - 1];
}

export class Bank implements Moves {
  /** The side of each door that stays where it is. */
  readonly hinges: number[];
  readonly parts: Parts;
  readonly swing: number[];
  /** How far down the card is: 0 where it hangs, 1 at the end of the reader. */
  card = 0;
  private speed: number[];
  private sway: number[];
  private swaying: number[];
  private chosen = -1;
  private touched = -1;
  private since = 0;
  private time = 0;
  private from = 0;
  private fall = 0;
  /** The card swings on its cord. */
  private lean = 0;
  private leaning = 0;
  /** What a hand holds: the card, and where it wants it, or a door. */
  private want: number | null = null;
  private armed = true;
  private grip: { door: number; to: number } | null = null;
  private m = Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0);

  constructor(hinges: number[], parts: Parts = NONE) {
    this.hinges = hinges;
    this.parts = parts;
    this.swing = hinges.map(() => 0);
    this.speed = hinges.map(() => 0);
    this.sway = hinges.map(() => 0);
    this.swaying = hinges.map(() => 0);
  }

  /** Opens one door and shuts the one that was open: the card goes through the reader, unless a hand has just done that. Null shuts them all. */
  open(door: number | null) {
    const next = door ?? -1;
    if (next === this.chosen) return;
    this.chosen = next;
    this.from = this.card;
    this.since = this.want === null ? 0 : DOWN;
  }
  touch(door: number | null) { this.touched = door ?? -1; }

  /* ── the card in a hand ── */
  hold() { this.want = this.card; this.armed = this.card < READ; }
  /** Pulls the card to this depth, and tells whether that read it. */
  slide(to: number): boolean {
    if (this.want === null) return false;
    this.want = clamp(to, -0.06, 1.04);
    if (this.want < AGAIN) this.armed = true;
    if (!this.armed || this.want < READ) return false;
    this.armed = false;
    return true;
  }
  drop() { this.want = null; }
  /** A pointer that brushes past lets it swing. */
  brush(dx: number) { if (this.want === null) this.leaning = clamp(this.leaning + dx * 0.03, -1.4, 1.4); }

  /* ── a door in a hand ── */
  take(door: number) { if (door < DOORS) this.grip = { door, to: this.swing[door] }; }
  turn(to: number) { if (this.grip) this.grip.to = clamp(to, 0, WIDEST); }
  /** Lets go of the door, which goes on the way it was moving. Tells whether it stays open. */
  let(): boolean {
    const g = this.grip;
    if (!g) return false;
    this.grip = null;
    const stays = this.swing[g.door] + this.speed[g.door] * 0.2 > ENOUGH;
    if (stays) { this.chosen = g.door; this.since = 99; } else if (this.chosen === g.door) this.chosen = -1;
    return stays;
  }

  step(dt: number, still: boolean, here = true) {
    if (here) this.since += dt;
    if (!still) this.time += dt;
    this.pull(dt, still);
    const read = still || this.since > DOWN + RUN, held = this.grip;
    this.swing.slice(0, DOORS).forEach((v, i) => {
      const before = this.speed[i], goal = i === this.chosen && read && here ? OPEN : i === this.touched && i !== this.chosen ? AJAR : 0;
      if (held?.door === i) {
        const next = still ? held.to : v + (held.to - v) * (1 - Math.exp(-28 * dt));
        this.speed[i] = still || dt <= 0 ? 0 : mix(before, (next - v) / dt, 1 - Math.exp(-24 * dt));
        this.swing[i] = next;
      } else if (still) { this.swing[i] = goal; this.speed[i] = 0; } else {
        this.speed[i] += ((goal - v) * 34 - before * 9.5) * dt;
        this.swing[i] = v + this.speed[i] * dt;
        /* a door cannot go into its own locker, nor through its neighbour: it knocks and stays */
        if (this.swing[i] < 0) { this.swing[i] = 0; this.speed[i] *= -0.2; }
        if (this.swing[i] > WIDEST) { this.swing[i] = WIDEST; this.speed[i] *= -0.2; }
      }
      /* the plate behind it swings in the draught */
      if (still) { this.sway[i] = this.swaying[i] = 0; return; }
      this.swaying[i] = clamp(this.swaying[i] + clamp(this.speed[i] - before, -1.2, 1.2) * 0.34, -1.1, 1.1) * Math.exp(-1.5 * dt) - this.sway[i] * 26 * dt;
      this.sway[i] = clamp(this.sway[i] + this.swaying[i] * dt, -0.26, 0.26);
    });
  }

  /** The card on its reel: in a hand, on its way through the reader, or drawn back up by the cord. */
  private pull(dt: number, still: boolean) {
    const old = this.card, goes = this.chosen >= 0 && this.since < DOWN;
    if (this.want !== null) this.card = still ? this.want : old + (this.want - old) * (1 - Math.exp(-36 * dt));
    else if (still) this.card = 0;
    else if (goes) this.card = mix(this.from, 1, ease(this.since / DOWN));
    else {
      this.fall += (-old * 70 - 4 - this.fall * 9) * dt;
      this.card = old + this.fall * dt;
      /* it knocks against the reel, which makes it swing. Hanging there is no knock */
      if (this.card < 0) { if (this.fall < -0.4) this.leaning += Math.min(-this.fall, 5) * 0.16; this.card = 0; this.fall = this.fall < -0.6 ? this.fall * -0.18 : 0; }
    }
    if (this.want !== null || goes || still) this.fall = 0;
    if (still) { this.lean = this.leaning = 0; return; }
    /* in the slot it cannot swing */
    const tight = clamp(this.card * 5, 0, 1);
    this.leaning = (this.leaning - this.lean * 30 * dt) * Math.exp(-(1.7 + tight * 30) * dt);
    this.lean = (this.lean + this.leaning * dt) * Math.exp(-tight * 18 * dt);
  }

  /** Where the light is that runs from the reader to a door, and how bright. */
  get light(): { at: Vec3; bright: number } {
    const { reel, slot, rail, lamps } = this.parts, gone = this.since - DOWN, y = reel[1] - this.parts.cord - this.card * this.parts.travel - 6, lamp = lamps[this.chosen];
    if (this.chosen < 0 || !lamp || gone < 0 || gone > RUN + FADE) return { at: [slot, y, reel[2] + 1.2], bright: clamp(this.card * 4, 0, 1) };
    const low = reel[1] - this.parts.cord - this.parts.travel - 6, z = lamp[2] + 0.6;
    return { at: along([[slot, low, reel[2] + 1.2], [slot, rail, z], [lamp[0], rail, z], [lamp[0], lamp[1], z]], ease(clamp(gone / RUN, 0, 1))), bright: gone < RUN ? 1 : 1 - (gone - RUN) / FADE };
  }

  /** Where a point of the card is now, which is counted from the end of its cord. */
  place([x, y, z]: Vec3): Vec3 { const m = this.m; return [0, 4, 8].map((r) => m[r] * x + m[r + 1] * y + m[r + 2] * z + m[r + 3]) as Vec3; }

  write(spin: Float32Array, units: Float32Array) {
    const { reel, cord, travel, hooks } = this.parts, n = Math.min(this.hinges.length, DOORS);
    for (let i = 0; i < n; i++) units.set([this.hinges[i], this.swing[i]], i * 2);
    for (let i = 0; i < n; i++) units.set([this.sway[i], hooks[i] ?? 0], (PLATES + i) * 2);
    const long = cord + this.card * travel, s = Math.sin(this.lean), c = Math.cos(this.lean), free = 1 - clamp(this.card * 6, 0, 1), t = free * (Math.sin(this.time * 0.9) * 0.16 + this.lean * 1.4), a = Math.cos(t), b = Math.sin(t);
    const x = reel[0] + s * long, y = reel[1] - c * long;
    this.m.set([c * a, -s, c * b, x, s * a, c, s * b, y, -b, 0, a, reel[2]]);
    units.set(this.m, CARD * 12);
    units.set([1, x - reel[0], 0, reel[0], 0, y - reel[1], 0, reel[1], 0, 0, 1, reel[2]], CORD * 12);
    const { at, bright } = this.light;
    units.set([1, 0, 0, at[0], 0, 1, 0, at[1], 0, 0, 1, at[2]], SPARK * 12);
    spin[CARD] = spin[CORD] = 1;
    spin[SPARK] = bright;
  }
}

/** The name of a thing in a sentence of the CMS: its longest run of words with a capital, the first word aside. The words are never changed. */
export function nameIn(point: string): string | null {
  const words = point.trim().split(/\s+/);
  let best: string[] = [], run: string[] = [];
  words.forEach((word, i) => {
    const bare = word.replace(/[.,;:!?)]+$/, "");
    if (i > 0 && /^[A-Z][\w&'’-]*$/.test(bare)) run.push(bare);
    else run = [];
    if (run.length > best.length) best = run;
    /* a comma or a full stop ends the name */
    if (bare !== word) run = [];
  });
  return best.length > 1 ? best.join(" ") : null;
}
