/* The moving parts of the lockers: a card that is read, then a door that opens. No drawing here. */
import type { Moves } from "./cloud";

/** How far a door swings open, in radians, and how far when it is only pointed at. */
export const OPEN = 1.92;
const AJAR = 0.17;
/** Doors that can move one by one. More of them are still drawn, but stay shut. */
export const DOORS = 62;
/** After the doors comes the card: how far it stands out of the reader. */
export const CARD = 63;
const OUT = 6.5;
/** The card is drawn back, pushed in and read before anything opens. */
const BACK = 0.14, READ = 0.5;

export class Bank implements Moves {
  /** The side of each door that stays where it is. */
  readonly hinges: number[];
  /** Where the reader is. */
  private x: number;
  readonly swing: number[];
  /** 1: held in front of the reader, 0: read. */
  card = 1;
  private speed: number[];
  private chosen = -1;
  private touched = -1;
  private since = 0;

  constructor(hinges: number[], reader = 0) {
    this.hinges = hinges;
    this.x = reader;
    this.swing = hinges.map(() => 0);
    this.speed = hinges.map(() => 0);
  }

  /** Opens one door and shuts the one that was open. Null shuts them all. */
  open(door: number | null) {
    const next = door ?? -1;
    if (next === this.chosen) return;
    this.chosen = next;
    this.since = 0;
  }
  touch(door: number | null) { this.touched = door ?? -1; }

  step(dt: number, still: boolean, here = true) {
    if (here) this.since += dt;
    const read = still || this.since > READ, inside = this.chosen >= 0 && (still || this.since > BACK);
    this.card += ((inside ? 0 : 1) - this.card) * (still ? 1 : 1 - Math.exp(-15 * dt));
    this.swing.forEach((v, i) => {
      const goal = i === this.chosen && read && here ? OPEN : i === this.touched && i !== this.chosen ? AJAR : 0;
      if (still) { this.swing[i] = goal; this.speed[i] = 0; return; }
      this.speed[i] += ((goal - v) * 34 - this.speed[i] * 9.5) * dt;
      this.swing[i] = v + this.speed[i] * dt;
      /* a door cannot go into its own locker: it knocks and stays */
      if (this.swing[i] < 0) { this.swing[i] = 0; this.speed[i] *= -0.2; }
    });
  }

  write(_: Float32Array, units: Float32Array) {
    for (let i = 0; i < Math.min(this.hinges.length, DOORS); i++) { units[i * 2] = this.hinges[i]; units[i * 2 + 1] = this.swing[i]; }
    units[CARD * 2] = this.x;
    units[CARD * 2 + 1] = this.card * OUT;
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
