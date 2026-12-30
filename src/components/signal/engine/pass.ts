import type { Eye, Moves, Vec3 } from "./cloud";

/** The card on its strap: how big it is, how far below the end of the strap it begins, and how high that end hangs at rest. */
export type Shape = { w: number; h: number; clasp: number; pivot: number };
type Spot = [x: number, y: number];

/** The strap is a chain of this many links. */
export const LINKS = 12;
/** How many logos fly out at the most, and how wide one is. */
export const MOST = 16, WIDE = 9;
/** Where in the numbers of the shader the logos and the strap begin: the card has the first three rows. */
export const ROWS = { logo: 3, strap: 19, twist: 31 };

/* everything is counted in units of the scene and seconds, and the card weighs 1 */
const TICK = 1 / 960, GRAVITY = 900, SPRING = 256 * LINKS, CLOTH = 90, CORD = 0.04, PIVOT = 0.35, FOOT = 0.65;
/** The most the strap can be stretched, and from where on letting go counts. */
const LONGEST = 17, FAR = 8;
/** How firmly the hand holds, and the fastest anything moves: a quick flick, not the jump of a pointer. */
const HAND = 120, FAST = 360;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const near = (a: number, b: number, speed: number, dt: number) => b + (a - b) * Math.exp(-speed * dt);

/** Places for `n` logos on both sides of the card, close to it, and how large they can be there. `room` is half as wide and half as high as the free part of the window. */
export function slots(n: number, room: Spot, card: Shape): { at: Spot[]; size: number } {
  const inner = card.w / 2 + 2.2, wide = Math.max(1, room[0] - inner - 1.5), high = room[1] * 2 - 3, each = Math.ceil(n / 2);
  let cols = 1, cell = 0;
  for (let c = 1; c <= each; c++) { const fits = Math.min(wide / c, high / Math.ceil(each / c)); if (fits > cell + 1e-9) { cell = fits; cols = c; } }
  const size = Math.min(1, cell / (WIDE * 1.18)), rows = Math.ceil(each / cols), dx = Math.min(wide / cols, WIDE * size * 1.8), dy = Math.min(high / rows, WIDE * size * 1.8);
  /* every second column hangs a little lower, where there is room for it */
  const shift = Math.min(dy / 4, (high - rows * dy) / 2), most = (high - rows * dy) / 2 - shift, middle = clamp(card.pivot - card.clasp - card.h / 2, -most, most);
  return {
    size,
    at: Array.from({ length: n }, (_, i): Spot => {
      const side = i % 2 ? -1 : 1, k = i >> 1, col = Math.floor(k / rows), row = k % rows, all = Math.min(rows, Math.ceil((n - (i % 2)) / 2) - col * rows);
      return [side * (inner + dx * (col + 0.5)), middle + ((all - 1) / 2 - row) * dy + (cols > 1 ? (col % 2 ? -shift : shift) : 0)];
    })
  };
}

type Flight = { x: number; y: number; vx: number; vy: number; light: number; size: number; wait: number };

/** A card that hangs on an elastic strap and can be pulled down, and the logos that fly out of it. */
export class Pass implements Moves {
  /** Whether the logos are out. */
  out = false;
  readonly logos: Flight[];
  readonly card: Shape;
  /** Seconds until the card falls into the picture, and whether its photo is there. It does not wait for a photo that takes long. */
  hold = 0;
  ready = true;
  private need: Spot;
  /** The end of each link, and last the weight of the card. */
  private x = new Float64Array(LINKS + 2);
  private y = new Float64Array(LINKS + 2);
  private u = new Float64Array(LINKS + 2);
  private v = new Float64Array(LINKS + 2);
  private less = Float64Array.from({ length: LINKS + 2 }, (_, i) => (i === 0 ? 0 : 1 / (i < LINKS ? CORD : i === LINKS ? PIVOT : FOOT)));
  /** From the end of the strap to the weight of the card. */
  private long: number;
  private top = NaN;
  private high = 0;
  private link = 0;
  private room: Spot = [0, 0];
  private at: Spot[] = [];
  private fits = 1;
  private grip: { t: number; side: number; from: Spot; want: Spot } | null = null;
  private yaw = 0;
  private spin = 0;
  private lean = 0;
  private falls = false;
  private since = 9;
  private time = 0;
  private rest = 0;
  private touched = -1;
  private m = Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0);

  /** `need` is the room the scene asks for, `count` how many logos there are. */
  constructor(card: Shape, need: Spot, count: number) {
    this.card = card;
    this.need = need;
    this.long = card.clasp + card.h * 0.6;
    this.logos = Array.from({ length: Math.min(MOST, count) }, () => ({ x: 0, y: 0, vx: 0, vy: 0, light: 0, size: 0, wait: 0 }));
  }

  /* ── what a visitor does ── */

  /** The card falls into the picture from above, with nothing out. */
  drop() {
    this.out = false;
    this.grip = null;
    this.logos.forEach((l) => { l.light = 0; });
    this.hold = 0.6;
    this.falls = true;
    if (!Number.isNaN(this.top)) this.lift();
  }
  /** Takes hold of the card at a point of the scene. */
  take([px, py]: Spot) {
    const [ax, ay, bx, by] = this.rod(), dx = (bx - ax) / this.long, dy = (by - ay) / this.long, t = clamp(((px - ax) * dx + (py - ay) * dy) / this.long, 0, 1.5), from: Spot = [ax + dx * t * this.long, ay + dy * t * this.long];
    this.falls = false;
    this.grip = { t, side: clamp((-(px - ax) * dy + (py - ay) * dx) / (this.card.w / 2), -1, 1), from, want: from };
  }
  /** Moves the hand this far from where it took hold. The strap gives way less and less. */
  pull(dx: number, dy: number) {
    const g = this.grip;
    if (!g) return;
    const x = g.from[0] + dx, y = g.from[1] + dy - this.top, far = Math.hypot(x, y) || 1, free = this.top - this.card.pivot + g.t * this.long, more = far - free;
    const k = more > 0 ? (free + LONGEST * (1 - Math.exp(-more / LONGEST))) / far : 1;
    g.want = [x * k, this.top + y * k];
  }
  /** Lets go, and tells whether the card had been pulled far enough. */
  let(): boolean {
    const far = this.far && this.grip !== null;
    this.grip = null;
    this.since = 0;
    return far;
  }
  /** Throws the logos out, or lets them fall. Without a hand on the card it moves as if there was one. */
  throw(out: boolean) {
    if (out === this.out) return;
    this.out = out;
    const [cx, cy] = this.middle();
    this.logos.forEach((l, i) => {
      if (out) {
        const [tx] = this.at[i] ?? [0, 0];
        Object.assign(l, { x: cx, y: cy, vx: (tx - cx) * 2.4, vy: 62 + ((i * 7) % 5) * 9, light: 0, size: 0.3, wait: 0.07 + i * 0.024 });
      } else Object.assign(l, { vx: (((i * 5) % 7) - 3) * 4, vy: 22 + ((i * 3) % 5) * 7, wait: ((i * 11) % 16) * 0.012 });
    });
    if (this.since > 0.2 && !this.falls) { this.v[LINKS] -= 95; this.v[LINKS + 1] -= 95; }
  }
  /** A pointer that brushes past gives the card a small push, but not on its way to a logo: the names beside the card stay free. */
  brush(dx: number) { if (!this.grip && !this.out) this.u[LINKS + 1] = clamp(this.u[LINKS + 1] + dx * 1.1, -60, 60); }
  /** Brings one logo out and dims the others, or none. */
  touch(logo: number | null) { this.touched = logo ?? -1; }

  /** How far the strap is stretched, and whether letting go now would count. */
  get stretch() { return Math.max(0, Math.hypot(this.x[LINKS], this.y[LINKS] - this.top) - (this.top - this.card.pivot)); }
  get far() { return this.stretch > FAR; }
  get held() { return this.grip !== null; }
  /** Nothing moves any more. */
  get calm() { return !this.falls && !this.grip && this.u.every((v) => Math.abs(v) < 0.05) && this.v.every((v) => Math.abs(v) < 0.05); }
  get chain(): Spot[] { return Array.from({ length: LINKS + 1 }, (_, i) => [this.x[i], this.y[i]]); }

  /* ── time ── */

  step(dt: number, still: boolean) {
    if (Number.isNaN(this.top)) return;
    this.since += dt;
    if (still) { this.falls = false; this.hang(); }
    else {
      this.time += dt;
      if (this.falls && (this.hold > 0 || (!this.ready && this.hold > -2.5))) this.hold -= dt;
      else {
        /* always the same small steps, so a slow frame does not tear the strap */
        this.rest = Math.min(this.rest + dt, 0.05);
        for (; this.rest >= TICK; this.rest -= TICK) this.tick();
        if (this.falls && this.y[LINKS] < this.card.pivot) this.falls = false;
      }
    }
    const g = this.grip, to = g ? g.side * 0.42 * clamp(0.3 + this.stretch / FAR, 0, 1) : this.lean * 0.16 + Math.sin(this.time * 0.6) * 0.05;
    if (still) { this.yaw = g ? to : 0; this.spin = 0; }
    else for (let left = dt; left > 0; left -= 0.008) { const h = Math.min(left, 0.008); this.spin += (46 * (to - this.yaw) - 3.4 * this.spin + clamp(this.u[LINKS + 1] - this.u[LINKS], -40, 40) * 0.12) * h; this.yaw += this.spin * h; }
    this.fly(dt, still);
  }

  private tick() {
    const { x, y, u, v, less } = this, N = LINKS, h = TICK;
    /* first what the cloth takes out of the movement, which can slow it down but never turn it round, then what pulls */
    for (const pulls of [false, true]) {
      if (pulls) for (let i = 1; i <= N + 1; i++) { const drag = 1 - (i < N ? 3 : this.falls ? 2.4 : 1.1) * h; u[i] *= drag; v[i] = v[i] * drag - GRAVITY * h; }
      for (let i = 1; i <= N; i++) {
        const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], d = Math.hypot(dx, dy) || 1e-9, more = d - this.link;
        if (more <= 0) continue; // a strap can only pull, and at twice its length it hardly gives way
        const nx = dx / d, ny = dy / d, sum = less[i - 1] + less[i];
        const push = pulls ? SPRING * (more + 4 * Math.max(0, more - this.link)) * h : (((u[i] - u[i - 1]) * nx + (v[i] - v[i - 1]) * ny) / sum) * (1 - Math.exp(-CLOTH * h * sum));
        u[i - 1] += nx * push * less[i - 1]; v[i - 1] += ny * push * less[i - 1];
        u[i] -= nx * push * less[i]; v[i] -= ny * push * less[i];
      }
    }
    const g = this.grip;
    if (g) {
      const a = 1 - g.t, b = g.t, px = x[N] * a + x[N + 1] * b, py = y[N] * a + y[N + 1] * b, su = u[N] * a + u[N + 1] * b, sv = v[N] * a + v[N + 1] * b, sum = a * a * less[N] + b * b * less[N + 1];
      /* the hand: a stiff spring without any swing of its own, whatever part of the card it holds */
      const k = 1 / (sum * (1 + 2 * HAND * h)), ix = ((g.want[0] - px) * HAND * HAND * h - su * 2 * HAND * h) * k, iy = ((g.want[1] - py) * HAND * HAND * h - sv * 2 * HAND * h) * k;
      u[N] += ix * a * less[N]; v[N] += iy * a * less[N];
      u[N + 1] += ix * b * less[N + 1]; v[N + 1] += iy * b * less[N + 1];
    }
    /* the card is stiff */
    const dx = x[N + 1] - x[N], dy = y[N + 1] - y[N], d = Math.hypot(dx, dy) || 1e-9, nx = dx / d, ny = dy / d, both = less[N] + less[N + 1], along = ((u[N + 1] - u[N]) * nx + (v[N + 1] - v[N]) * ny) / both;
    u[N] += nx * along * less[N]; v[N] += ny * along * less[N];
    u[N + 1] -= nx * along * less[N + 1]; v[N + 1] -= ny * along * less[N + 1];
    for (let i = 1; i <= N + 1; i++) {
      const slow = Math.min(1, FAST / (Math.hypot(u[i], v[i]) || 1));
      x[i] += (u[i] *= slow) * h; y[i] += (v[i] *= slow) * h;
    }
    const ex = x[N + 1] - x[N], ey = y[N + 1] - y[N], e = Math.hypot(ex, ey) || 1e-9, off = (e - this.long) / e / both;
    x[N] += ex * off * less[N]; y[N] += ey * off * less[N];
    x[N + 1] -= ex * off * less[N + 1]; y[N + 1] -= ey * off * less[N + 1];
  }

  private fly(dt: number, still: boolean) {
    const floor = -this.room[1];
    this.logos.forEach((l, i) => {
      const [sx, sy] = this.at[i], one = this.touched === i, dim = this.touched >= 0 && !one;
      if (still) { Object.assign(l, { x: sx, y: sy, vx: 0, vy: 0, wait: 0, light: this.out ? (dim ? 0.5 : 1) : 0, size: one ? 1.16 : 1 }); return; }
      if (l.wait > 0) { l.wait -= dt; return; }
      for (let left = dt; left > 0; left -= 0.008) {
        const h = Math.min(left, 0.008);
        if (this.out) {
          l.vx += ((sx + Math.sin(this.time * 0.8 + i * 2.1) * 0.5 - l.x) * 27 - l.vx * 6.6) * h;
          l.vy += ((sy + Math.cos(this.time * 0.66 + i * 1.3) * 0.6 - l.y) * 27 - l.vy * 6.6) * h;
        } else if (l.light > 0) l.vy -= 260 * h;
        l.x += l.vx * h;
        l.y += l.vy * h;
      }
      if (this.out) { l.light = near(l.light, dim ? 0.5 : 1, 9, dt); l.size = near(l.size, one ? 1.16 : 1, one || l.size > 1 ? 14 : 5, dt); }
      else l.light = Math.min(l.light, clamp((l.y - floor + 5) / 9, 0, 1));
    });
  }

  /* ── where everything is ── */

  private rod(): [number, number, number, number] { return [this.x[LINKS], this.y[LINKS], this.x[LINKS + 1], this.y[LINKS + 1]]; }
  /** The strap hangs straight down, or to where the hand has it. */
  private hang() {
    const g = this.grip, free = this.top - this.card.pivot, dx = g ? g.want[0] : 0, dy = g ? g.want[1] - this.top : -1, far = Math.hypot(dx, dy) || 1, end = g ? Math.max(1, far - g.t * this.long) : free;
    for (let i = 0; i <= LINKS + 1; i++) { const d = i <= LINKS ? (end * i) / LINKS : end + this.long; this.x[i] = (dx / far) * d; this.y[i] = this.top + (dy / far) * d; }
    this.u.fill(0);
    this.v.fill(0);
  }
  /** The card waits above the window, a little to the side, with the strap loose. */
  private lift() {
    const end = this.top + this.card.clasp + this.card.h;
    for (let i = 0; i <= LINKS + 1; i++) { const k = Math.min(1, i / LINKS); this.x[i] = k * 4; this.y[i] = this.top + k * (end - this.top) - (i > LINKS ? this.long : 0); }
    this.u.fill(0);
    this.v.fill(0);
    this.yaw = 0.5;
    this.spin = 0;
  }
  private measure({ free }: Eye) {
    const one = Math.min(free.h / this.need[1], free.w / this.need[0]), top = (free.y + free.h / 2) / one + 3, room: Spot = [free.w / 2 / one, free.h / 2 / one];
    if (top === this.top && room[0] === this.room[0] && room[1] === this.room[1]) return;
    const first = Number.isNaN(this.top), pull = Array.from({ length: LINKS }, (_, i) => (GRAVITY * (1 + CORD * (LINKS - 1 - i))) / SPRING).reduce((a, b) => a + b, 0);
    const moved = top - this.top;
    this.top = top;
    this.high = room[1];
    this.room = room;
    this.link = (top - this.card.pivot - pull) / LINKS;
    ({ at: this.at, size: this.fits } = slots(this.logos.length, room, this.card));
    if (first) { if (this.falls) this.lift(); else this.hang(); }
    else for (let i = 0; i < LINKS; i++) this.y[i] += moved * (1 - i / LINKS);
  }
  /** Where the middle of the card is. */
  middle(): Spot { const [x, y] = this.place([0, -this.card.clasp - this.card.h / 2, 0]); return [x, y]; }
  /** Where a point of the card is now, which is counted from the end of the strap. */
  place([x, y, z]: Vec3): Vec3 {
    const m = this.m;
    return [0, 4, 8].map((r) => m[r] * x + m[r + 1] * y + m[r + 2] * z + m[r + 3]) as Vec3;
  }
  /** Whether a point of the scene is on the card, on its photo, or on the strap. */
  on([px, py]: Spot): "card" | "strap" | null {
    const m = this.m, dx = px - m[3], dy = py - m[7], up = dx * m[1] + dy * m[5], side = dx * m[5] - dy * m[1];
    if (Math.abs(side) < this.card.w / 2 + 0.6 && up < 0.6 && up > -this.card.clasp - this.card.h - 0.6) return "card";
    return this.chain.some(([x, y], i) => i > 0 && Math.abs(px - x) < 4 && py > y - 1 && py < y + this.link + 1) ? "strap" : null;
  }
  /** How large a logo is drawn. */
  sizeOf(logo: number) { return this.logos[logo].size * this.fits; }

  write(spin: Float32Array, units: Float32Array, eye: Eye) {
    this.measure(eye);
    const { free, pointer } = eye, [ax, ay, bx, by] = this.rod(), dx = (bx - ax) / this.long, dy = (by - ay) / this.long, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.lean = pointer.over ? clamp(((pointer.x * eye.width - free.x) / free.w - 0.5) * 2, -1, 1) : 0;
    /* its right, its top and its front, as three rows */
    this.m.set([-dy * c, -dx, -dy * s, ax, dx * c, -dy, dx * s, ay, -s, 0, c, 0]);
    spin[0] = 1;
    units.set(this.m, 0);
    for (let i = 0; i < MOST; i++) { const l = this.logos[i]; units.set(l ? [l.x, l.y, l.size * this.fits, l.light] : [0, 0, 0, 0], (ROWS.logo + i) * 4); }
    for (let i = 0; i <= LINKS; i++) { units[ROWS.strap * 4 + i * 2] = this.x[i]; units[ROWS.strap * 4 + i * 2 + 1] = this.y[i]; }
    units.set([this.yaw, (this.top - this.high) / (this.top - this.card.pivot), 0, 0], ROWS.twist * 4);
  }
}
