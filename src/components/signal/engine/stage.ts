import { clamp, damp, mix, rnd, STRIDE, type Scene, type Vec3 } from "./cloud";
import { Pace, SIZES } from "./pace";
import { RINGS, UNITS } from "./rack";
import { Renderer, type Camera, type Loaded, type Look } from "./renderer";

const LENS = 1 / Math.tan(0.3);

export type Rect = { x: number; y: number; w: number; h: number };
type Ready = { scene: Scene; loaded: Loaded };

/**
 * Holds the clouds, turns one into another, moves the camera and lights what is pointed at.
 * Every cloud is padded to the same number of points, so any one can become any other.
 */
export class Stage {
  readonly look: Look = {
    p: 1, soft: 0, mode: 0, lamp: 0, time: 0, flat: 0, fog: 0, blur: 0, sharp: 200, most: 1, replay: 1, played: 1, mask: 0, open: 0, rest: [1, 1], settled: 1, glow: 0.6, split: 0, maskKind: 0,
    mouse: [9, 9], light: [0, 0], sweep: [0, 0], pick: [-9, 0], ring: [0, 0, 9], focus: [0, 0, 0], lit: new Uint32Array(24),
    spin: new Float32Array(RINGS * 2), units: new Float32Array(UNITS * 4), ways: null
  };
  readonly cam: Camera = { t: [0, 0, 0], dist: 300, yaw: 0, pitch: 0, f: LENS, aspect: 1, ox: 0, oy: 0 };

  /** The part of the window the picture may use, in pixels. */
  free: Rect = { x: 0, y: 0, w: 1, h: 1 };
  width = 1;
  height = 1;
  /** Motion is turned down on this device. */
  still = false;
  /** The picture is above the text, not beside it. */
  stacked = false;
  /** Where the page begins on the screen. A phone moves it when its keyboard is open. */
  top = 0;
  pointer = { x: 0.7, y: 0.4, over: false };
  /** The real photo is being shown, so the relief lies down behind it. */
  flat = false;
  /** 0 closed, 1 pulled apart. */
  apart = 0;
  /** What is pointed at: a file or commit in the picture, and a group from the text. */
  picked = -9;
  group: { kind: 1 | 2; ids?: number[] } | null = null;
  /** The camera goes in on this point before the picture changes, all the way (1) or as far as a hand has drawn it. */
  lead: Vec3 | null = null;
  /** A part of the picture is in the hand, or about to be: the pointer does not bend it. */
  steady = false;
  lean = 1;
  /** How much of a history is lit while someone goes through it by date. Null plays it to its end. */
  until: number | null = null;

  scene: Scene | null = null;
  onFrame: (() => void) | null = null;
  /** This device cannot draw the picture after all. */
  onFail: ((error: unknown) => void) | null = null;

  private gl: Renderer;
  private kept = new Map<string, Ready>();
  private a: Ready | null = null;
  private b: Ready | null = null;
  private order = new Uint32Array(0);
  /** For each light that a picture has no use for, the one it hides at. */
  private spare = new Float32Array(0);
  private waiting: Scene | null = null;
  private turn = { yaw: 0, pitch: 0, vyaw: 0, vpitch: 0, held: false, used: false };
  private sway = [0, 0];
  private arrival = 1;
  private clock = 0;
  private raf = 0;
  private last = 0;
  private pace = new Pace();
  private lost: (e: Event) => void;
  private back: () => void;

  constructor(private canvas: HTMLCanvasElement, readonly capacity: number) {
    this.gl = new Renderer(canvas);
    this.lost = (e) => { e.preventDefault(); };
    this.back = () => {
      this.gl.setup();
      const scenes = [...this.kept.values()].map((r) => r.scene), now = this.scene;
      this.kept.clear();
      scenes.forEach((s) => this.keep(s));
      if (now) { this.a = this.b = this.kept.get(now.key) ?? this.keep(now); this.look.p = 1; }
    };
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.back);
  }

  get compiled() { return this.gl.compiled; }

  /** Pads a cloud to the common size and puts it in one fixed shuffled order, so a point keeps its place in the crowd. */
  private keep(scene: Scene): Ready {
    const N = this.capacity, src = scene.cloud.data, n = Math.min(scene.cloud.count, N), out = new Float32Array(N * STRIDE);
    if (this.order.length !== N) {
      this.spare = Float32Array.from({ length: N }, (_, i) => rnd(i, 5) * 0.99999);
      this.order = Uint32Array.from({ length: N }, (_, i) => i);
      for (let i = N - 1; i > 0; i--) {
        const j = Math.floor(rnd(i, 77) * (i + 1)), t = this.order[i];
        this.order[i] = this.order[j];
        this.order[j] = t;
      }
    }
    for (let i = 0; i < N; i++) {
      const from = (i < n ? i : Math.floor(this.spare[i] * n)) * STRIDE, to = this.order[i] * STRIDE;
      for (let k = 0; k < STRIDE; k++) out[to + k] = src[from + k];
      if (i >= n) { out[to + 4] = 0; out[to + 6] = -1; } // spare points wait in the dark
    }
    const ready = { scene, loaded: this.gl.load(out, scene.cloud.solids) };
    this.kept.set(scene.key, ready);
    return ready;
  }

  /** Turns the picture into another one. The next change waits until the running one is done. */
  show(scene: Scene, at?: Vec3) {
    if (this.b && this.look.p < 1) { this.waiting = scene; return; }
    /* someone who comes back before the next picture was drawn stands before the whole of this one again */
    if (this.b?.scene === scene) { this.lead = null; return; }
    const old = this.b, known = this.kept.get(scene.key);
    if (known && known.scene !== scene) { this.gl.free(known.loaded); this.kept.delete(scene.key); }
    this.waiting = null;
    this.b = this.kept.get(scene.key) ?? this.keep(scene);
    this.a = old && old.loaded !== this.b.loaded ? old : this.b;
    this.scene = scene;
    const s = this.look;
    s.focus = at ?? [0, 0, 0];
    s.mode = scene.mode;
    s.p = !old || this.still ? 1 : 0;
    /* another version of the same picture only moves the lights that differ */
    s.soft = scene.like && old?.scene.like === scene.like ? 1 : 0;
    if (s.soft) { if (s.p === 1) this.tidy(); return; }
    s.settled = s.p;
    s.played = s.replay;
    s.replay = this.still ? 1 : 0;
    this.arrival = this.still ? 1 : 0;
    this.picked = -9;
    this.group = null;
    this.lead = this.until = null;
    this.steady = false;
    this.lean = 1;
    this.apart = 0;
    Object.assign(this.turn, { yaw: 0, pitch: 0, vyaw: 0, vpitch: 0, used: false });
    if (!old || this.still) this.snap();
    if (s.p === 1) this.tidy();
  }

  /** Lets go of every cloud that is not on screen. */
  private tidy() {
    for (const [key, r] of this.kept) if (r !== this.a && r !== this.b) { this.gl.free(r.loaded); this.kept.delete(key); }
  }

  /** How many clouds are on the graphics card, for the tests. */
  get held() { return this.kept.size; }

  /** Another window is shown at once. In the same window only the free part changed, and the camera moves over to it. */
  resize(width: number, height: number, ratio: number, free: Rect) {
    const same = width === this.width && height === this.height && ratio === this.ratio;
    this.width = width;
    this.height = height;
    this.free = free;
    this.ratio = ratio;
    this.fit();
    if (!same) this.snap();
  }
  private ratio = 1;
  private fit() {
    const r = Math.min(this.ratio, 2) * SIZES[this.pace.size], w = Math.max(1, Math.round(this.width * r)), h = Math.max(1, Math.round(this.height * r));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.cam.aspect = this.width / this.height;
  }

  private aim(): Camera {
    const s = this.scene!, { free, width, height } = this, open = this.look.open, ox = ((free.x + free.w / 2) / width) * 2 - 1, oy = 1 - ((free.y + free.h / 2) / height) * 2;
    /* on a walk the camera stands where the walk says, and the lens makes what it looks at fit */
    if (s.walk) {
      const { target, ...v } = s.walk.view(), room = Math.max(s.h / 2 / (free.h / height), s.w / 2 / ((width / height) * (free.w / width)));
      return { t: target, dist: v.dist, yaw: v.yaw, pitch: v.pitch, f: s.walk.dist / room, aspect: width / height, ox, oy };
    }
    const tall = s.h + open * (s.taller ?? 0), lead = this.lead, near = lead ? mix(1, 0.74, this.lean) : 1, over = 0.7 * this.lean;
    const dist = LENS * Math.max(tall / 2 / (free.h / height), s.w / 2 / ((width / height) * (free.w / width)));
    return {
      t: lead ? [mix(s.target[0], lead[0], over), mix(s.target[1], lead[1], over), mix(s.target[2], lead[2], over)] : [s.target[0], s.target[1] + (open * (s.taller ?? 0)) / 2, s.target[2]], dist: dist * near, yaw: s.yaw + this.turn.yaw, pitch: s.pitch + this.turn.pitch, f: LENS, aspect: width / height, ox, oy
    };
  }
  private snap() {
    if (this.scene) Object.assign(this.cam, this.aim());
  }

  /** Where a point of the scene is on screen, in pixels, and how far away. */
  project([x, y, z]: Vec3): [number, number, number] {
    const c = this.cam;
    x -= c.t[0]; y -= c.t[1]; z -= c.t[2];
    const a = Math.cos(c.yaw), b = Math.sin(c.yaw), e = Math.cos(c.pitch), d = Math.sin(c.pitch);
    [x, z] = [x * a + z * b, z * a - x * b];
    [y, z] = [y * e - z * d, y * d + z * e];
    const w = c.dist - z;
    return [(((x * c.f) / c.aspect / w + c.ox + 1) / 2) * this.width, ((1 - ((y * c.f) / w + c.oy)) / 2) * this.height, w];
  }

  /** The line of sight through a point of the screen: where it starts and where it goes, in the scene. */
  ray(px: number, py: number): [from: Vec3, to: Vec3] {
    const c = this.cam, x = ((((px / this.width) * 2 - 1 - c.ox) * c.aspect) / c.f), y = (1 - ((py - this.top) / this.height) * 2 - c.oy) / c.f;
    const back = ([a, b, d]: Vec3): Vec3 => {
      const e = Math.cos(c.pitch), s = Math.sin(c.pitch), p = Math.cos(c.yaw), q = Math.sin(c.yaw), yy = b * e + d * s, zz = d * e - b * s;
      return [a * p - zz * q, yy, zz * p + a * q];
    };
    const eye = back([0, 0, c.dist]);
    return [[eye[0] + c.t[0], eye[1] + c.t[1], eye[2] + c.t[2]], back([x, y, -1])];
  }

  /** Turning by hand. */
  grab() { this.turn.held = this.turn.used = true; this.turn.vyaw = this.turn.vpitch = 0; }
  drag(dx: number, dy: number, dt: number) {
    const t = this.turn, yaw = dx * 0.0062, pitch = dy * 0.0042;
    t.yaw = this.within(t.yaw + yaw);
    t.pitch = this.tilted(t.pitch + pitch);
    t.vyaw = mix(t.vyaw, yaw / Math.max(dt, 0.004), 0.5);
    t.vpitch = mix(t.vpitch, pitch / Math.max(dt, 0.004), 0.5);
  }
  release() {
    this.turn.held = false;
    if (this.still) this.turn.vyaw = this.turn.vpitch = 0;
  }
  /** Something that stands against a wall cannot be turned all the way round. */
  private within(yaw: number) { const most = this.scene?.orbit; return typeof most === "number" ? clamp(yaw, -most, most) : yaw; }
  private tilted(pitch: number) { return typeof this.scene?.orbit === "number" ? clamp(pitch, -0.08, 0.3) : clamp(pitch, -0.5, 0.75); }

  /** Something was confirmed: light runs over the picture once more. */
  thank() {
    if (this.still) return;
    this.arrival = 0;
    this.ripple(this.free.x + this.free.w / 2, this.free.y + this.free.h / 2);
  }

  /** A press sends out one ring of light. */
  ripple(x: number, y: number) { if (!this.still) this.look.ring = [(x / this.width) * 2 - 1, 1 - ((y - this.top) / this.height) * 2, 0]; }

  run() {
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const real = (now - this.last) / 1000;
      this.last = now;
      if (document.hidden || !this.b) return;
      try {
        if (!this.compiled) return;
        /* a new size empties the canvas, so it comes before the drawing */
        if (this.clock > 2 && this.pace.frame(real)) this.fit();
        this.frame(clamp(real, 0, 0.05));
      } catch (error) {
        cancelAnimationFrame(this.raf);
        this.onFail?.(error);
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  private frame(dt: number): void {
    const s = this.look, c = this.cam, t = this.turn, B = this.b!, scene = B.scene;
    this.clock += dt;
    if (!this.still) s.time += dt;
    if (s.p < 1) {
      s.p = Math.min(1, s.p + dt / (s.soft ? 0.26 : this.waiting ? 0.5 : 1.9));
      if (s.p === 1) {
        if (!s.soft) s.settled = 0;
        this.a = B;
        this.tidy();
        const next = this.waiting;
        this.waiting = null;
        if (next) { this.show(next); return this.frame(dt); }
      }
    } else s.settled = Math.min(1, s.settled + dt * 2);

    /* one sweep of light when a face or a picture arrives, and the commits light up in order */
    if (s.p === 1) {
      this.arrival = Math.min(1, this.arrival + dt / 0.8);
      s.replay = this.until === null ? Math.min(1, s.replay + dt / 2.6) : damp(s.replay, this.until, this.still ? 99 : 18, dt);
    }
    const half = (scene.plane?.[0] ?? 104) * 0.62, k = this.arrival * this.arrival * (3 - 2 * this.arrival);
    s.sweep = (scene.plane || scene.lamp) && this.arrival < 1 && s.p === 1 ? [mix(-half, half, k), Math.sin(this.arrival * Math.PI) ** 0.5] : [0, 0];

    const moving = this.still ? 0 : Math.max(s.p < 1 && !s.soft ? Math.sin(s.p * Math.PI) : 0, Math.exp(-s.ring[2] * 3.2) * 0.8);
    s.split = moving < 0.03 ? 0 : (moving * 1.6 * this.canvas.width) / this.width;
    s.ring[2] += dt;

    /* a picture that is still on screen while it turns into something else keeps moving too, with its own numbers */
    const old = this.a !== this.b ? this.a!.scene.moves : undefined, now = scene.moves;
    if (old !== now) old?.step(dt, this.still, true);
    now?.step(dt, this.still, s.p > 0.75);

    s.open = damp(s.open, this.apart * 6.5, this.still ? 99 : 4, dt);
    s.flat = damp(s.flat, this.flat ? 1 : 0, this.still ? 99 : 7, dt);
    s.glow = damp(s.glow, scene.glow * (1 - s.flat * 0.7), 3, dt);
    s.fog = damp(s.fog, scene.fog ?? 0, 3, dt);
    s.blur = damp(s.blur, (scene.blur ?? 0) * (1 - s.flat), 3, dt);
    s.most = damp(s.most, scene.walk ? 0.0095 : 1, this.still ? 99 : 5, dt);
    s.lamp = damp(s.lamp, scene.lamp ? Math.max(0, s.p * 1.5 - 0.5) * (1 - s.flat) : 0, 4, dt);
    const at: [number, number] = [this.pointer.x * 2 - 1, 1 - this.pointer.y * 2], over = this.pointer.over;
    s.light = [damp(s.light[0], over ? at[0] : c.ox + Math.sin(s.time * 0.5) * 0.55, 5, dt), damp(s.light[1], over ? at[1] : c.oy + 0.25 + Math.cos(s.time * 0.37) * 0.3, 5, dt)];
    s.mouse = over && scene.orbit !== true && !scene.like && !this.lead && !this.steady ? at : [9, 9]; // words that are edited are not pushed aside, nor what is in the hand
    if (this.picked >= 0) s.pick[0] = this.picked;
    s.pick[1] = damp(s.pick[1], this.picked >= 0 ? 1 : 0, 14, dt);
    if (this.group) {
      s.maskKind = this.group.kind;
      s.lit.fill(0);
      for (const id of this.group.ids ?? []) if (id < 768) s.lit[id >> 5] |= 1 << (id & 31);
    }
    s.mask = damp(s.mask, this.group ? 1 : 0, 9, dt);
    if (s.mask < 0.004 && !this.group) s.mask = 0;

    if (scene.orbit && !t.held) {
      t.yaw = this.within(t.yaw + t.vyaw * dt);
      t.pitch = this.tilted(t.pitch + t.vpitch * dt);
      t.vyaw = damp(t.vyaw, 0, 2.2, dt);
      t.vpitch = damp(t.vpitch, 0, 4, dt);
      if (scene.orbit === true && !t.used && !this.still && this.picked < 0 && !this.group && this.until === null && s.rest[1] === 1) t.yaw += dt * 0.07; // turns slowly until someone takes hold of it
    }

    const g = this.aim(), ease = this.still ? 99 : s.p < 1 && !s.soft ? 2.2 : scene.walk ? 16 : scene.orbit ? 12 : 3, quiet = this.still || scene.orbit === true || this.flat, sway = scene.walk?.view().sway ?? scene.sway;
    this.sway[0] = damp(this.sway[0], quiet || !over ? 0 : (this.pointer.x - 0.6) * sway, 3, dt);
    this.sway[1] = damp(this.sway[1], quiet || !over ? 0 : (this.pointer.y - 0.5) * sway, 3, dt);
    for (let i = 0; i < 3; i++) c.t[i] = damp(c.t[i], g.t[i], ease, dt);
    c.yaw = damp(c.yaw, g.yaw + (quiet ? 0 : -this.sway[0] * 0.4 + Math.sin(s.time * 0.23) * 0.045 * sway), ease, dt);
    c.pitch = damp(c.pitch, g.pitch + (quiet ? 0 : this.sway[1] * 0.14), ease, dt);
    c.dist = damp(c.dist, g.dist, ease, dt);
    c.f = damp(c.f, g.f, ease, dt);
    c.ox = damp(c.ox, g.ox, ease, dt);
    c.oy = damp(c.oy, g.oy, ease, dt);
    s.sharp = damp(s.sharp, c.dist - (now?.front ?? scene.front ?? 0), this.still ? 99 : now?.front ? 14 : 6, dt);
    /* where they are is told last, because some of them stand before the camera, wherever it is */
    if (old !== now) old?.write(s.spin.subarray(0, RINGS), s.units.subarray(0, UNITS * 2), this);
    now?.write(s.spin.subarray(RINGS), s.units.subarray(UNITS * 2), this);
    s.rest = [this.a!.scene.moves?.others ?? 1, now?.others ?? 1];
    s.ways = scene.ways ?? this.a!.scene.ways ?? null;
    this.gl.draw(this.a!.loaded, B.loaded, this.capacity, c, s);
    this.onFrame?.();
  }

  close() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.back);
    for (const r of this.kept.values()) this.gl.free(r.loaded);
    this.kept.clear();
    this.gl.close();
  }
}
