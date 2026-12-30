/* The moving parts of the vault: rings that turn and units that slide out. No drawing here. */
import type { Moves } from "./cloud";

/** Doors in one ring. One is always left shut, so a ring is never without a place to turn to. */
export const SLOTS = 10;
export const TURN = (Math.PI * 2) / SLOTS;
/** Rings and units the graphics card can move one by one. More of them are still drawn. */
export const RINGS = 12;
export const UNITS = 64;
/** Where a chosen unit stands: a little to the left, so its side shows when it slides out. */
export const AIM = -0.42;
/** How far a unit slides out, in scene units. */
export const REACH = 15;
/** How far out a unit comes when the pointer is on it, as a part of that. */
const PEEK = 0.2;
/** Drawn out further than this by hand it opens. Let go before, and it slides back. */
export const HALF = 0.5;
/** The parts of a unit that do not simply go along with it. The number of the unit plus this many times UNITS is their id. */
export const PART = { clamp: 1, bolt: 2, rail: 3, inside: 4 };

export type Seat = { ring: number; angle: number };
export type Layout = { rings: { name: string; units: number[] }[]; seats: Seat[] };

/** Hangs each project in the ring of its year, first year at the bottom. A full ring gets another one above it. */
export function layoutOf(names: string[]): Layout {
  const rings: Layout["rings"] = [], seats: Seat[] = new Array(names.length);
  for (const name of new Set(names)) {
    const units = names.flatMap((n, i) => (n === name ? [i] : []));
    for (let k = 0; k < units.length; k += SLOTS - 1) rings.push({ name, units: units.slice(k, k + SLOTS - 1) });
  }
  rings.forEach(({ units }, ring) => units.forEach((u, i) => { seats[u] = { ring, angle: (i - (units.length - 1) / 2) * TURN }; }));
  return { rings, seats };
}

/** The same turn, the short way round: between half a turn back and half a turn on. */
const short = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export class Rack implements Moves {
  readonly layout: Layout;
  readonly spin: number[];
  readonly out: number[];
  private speed: number[];
  private goal: number[];
  /** Where each ring was left by hand. It goes back there when nothing on it is chosen. */
  private rest: number[];
  private held = -1;
  /** The unit that a hand draws out: how far it was out, where its ring stood, and how far that has to turn to show it. */
  private drawn = { unit: -1, out: 0, spin: 0, way: 0 };
  private chosen = -1;
  private touched = -1;
  private whenOut: (() => void) | null = null;

  constructor(layout: Layout) {
    this.layout = layout;
    this.spin = layout.rings.map(() => 0);
    this.speed = layout.rings.map(() => 0);
    this.goal = layout.rings.map(() => 0);
    this.rest = layout.rings.map(() => 0);
    this.out = layout.seats.map(() => 0);
  }

  angleOf(unit: number) { return this.layout.seats[unit].angle + this.spin[this.layout.seats[unit].ring]; }

  /** Every ring starts somewhere else and turns into place, like the dial of a safe. */
  deal() { this.spin.forEach((_, j) => { this.spin[j] = (j % 2 ? -1 : 1) * (1.5 + 0.45 * j); this.speed[j] = 0; }); }

  /** Turns a unit to the front and slides it out. Null slides it back, and the ring returns to where it was. */
  choose(unit: number | null) {
    const old = this.layout.seats[this.chosen]?.ring, at = unit === null ? undefined : this.layout.seats[unit].ring;
    if (old !== undefined && old !== at) this.goal[old] = this.spin[old] + short(this.rest[old] - this.spin[old]);
    this.chosen = unit ?? -1;
    this.whenOut = null;
    if (unit !== null) { const { ring } = this.layout.seats[unit]; this.goal[ring] = this.spin[ring] + short(AIM - this.angleOf(unit)); }
  }
  /** Turns a unit to the front and slides it out, and tells when it is out. */
  pull(unit: number): Promise<void> { this.choose(unit); return new Promise((done) => { this.whenOut = done; }); }
  touch(unit: number | null) { this.touched = unit ?? -1; }

  grab(ring: number) { this.held = ring; this.speed[ring] = 0; }
  drag(by: number, dt: number) {
    if (this.held < 0) return;
    this.spin[this.held] += by;
    this.speed[this.held] = this.speed[this.held] * 0.5 + Math.max(-9, Math.min(9, by / Math.max(dt, 0.004))) * 0.5;
  }
  /** Lets the ring run on and come to rest with one of its projects in front. Past the last one it goes back to it, so nobody is left before shut doors only. */
  release() {
    const j = this.held;
    if (j < 0) return;
    const to = this.spin[j] + this.speed[j] * 0.35, turned = short(to), last = ((this.layout.rings[j].units.length - 1) / 2) * TURN;
    this.goal[j] = this.rest[j] = to - turned + Math.max(-last, Math.min(last, Math.round(turned / TURN) * TURN));
    this.held = -1;
  }

  /** A hand takes hold of a unit to draw it out. */
  take(unit: number) {
    const { ring } = this.layout.seats[unit];
    this.held = ring;
    this.speed[ring] = 0;
    this.drawn = { unit, out: this.out[unit], spin: this.spin[ring], way: short(AIM - this.angleOf(unit)) };
  }
  /** Draws it out by this much, counted from where it was taken. Its ring turns with it, so that its side comes into view. At the end of the rails it hardly gives. */
  draw(by: number) {
    const { unit, out, spin, way } = this.drawn;
    if (unit < 0) return;
    const to = Math.max(0, out + by), at = to < 1 ? to : 1 + 0.05 * (1 - Math.exp(1 - to)), k = Math.max(0, Math.min(1, (at - out) / Math.max(0.05, 1 - out)));
    this.out[unit] = at;
    this.spin[this.held] = spin + way * k * k * (3 - 2 * k);
  }
  /** Lets go of it. True when it was drawn out far enough to open, else it slides back and its ring returns. */
  drop(): boolean {
    const { unit } = this.drawn, opens = unit >= 0 && this.out[unit] > HALF;
    if (unit >= 0) this.held = this.drawn.unit = -1;
    return opens;
  }

  step(dt: number, still: boolean, slide = true) {
    this.spin.forEach((_, j) => {
      if (j === this.held) return;
      if (still) { this.spin[j] = this.goal[j]; this.speed[j] = 0; return; }
      this.speed[j] += ((this.goal[j] - this.spin[j]) * 30 - this.speed[j] * 11) * dt;
      this.spin[j] += this.speed[j] * dt;
    });
    if (slide) this.out.forEach((v, u) => { if (u !== this.drawn.unit) this.out[u] = v + ((u === this.chosen ? 1 : u === this.touched ? PEEK : 0) - v) * (still ? 1 : 1 - Math.exp(-6 * dt)); });
    if (this.whenOut && this.out[this.chosen] > 0.95) { this.whenOut(); this.whenOut = null; }
  }

  write(spin: Float32Array, units: Float32Array) {
    for (let j = 0; j < Math.min(RINGS, this.spin.length); j++) spin[j] = this.spin[j];
    for (let u = 0; u < Math.min(UNITS, this.out.length); u++) { units[u * 2] = this.angleOf(u); units[u * 2 + 1] = this.out[u] * REACH; }
  }
}
