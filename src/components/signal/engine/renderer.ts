import { STRIDE } from "./cloud";
import { ACROSS, DOWN } from "./letters";
import { BLUR_FS, DOTS_FS, DOTS_VS, JOIN_FS, SCREEN_VS, SHRINK_FS, SOLID_FS, SOLID_VS } from "./shaders";

const INK = [6 / 255, 8 / 255, 13 / 255] as const;

/** Everything the point shader reads, apart from the camera. */
export type Look = {
  p: number; soft: number; mode: number; lamp: number; time: number; flat: number; fog: number; blur: number; sharp: number;
  /** The largest a point can get, as a part of the height of the picture. */
  most: number;
  /** How much of a history is lit, in the picture and in the one it is leaving. */
  replay: number; played: number; mask: number; open: number;
  /** How bright everything beside the moving parts is, in both pictures. */
  rest: [number, number]; settled: number; glow: number; split: number; maskKind: number;
  mouse: [number, number]; light: [number, number]; sweep: [number, number]; pick: [number, number];
  ring: [number, number, number]; focus: [number, number, number];
  lit: Uint32Array;
  /** What moves, in the old picture and then in the new one: the turn of each ring, and two numbers for each unit. */
  spin: Float32Array; units: Float32Array;
  /** How far each light of a message is on its way, while there is a hand to lie in. */
  ways: Float32Array | null;
};
export type Camera = { t: [number, number, number]; dist: number; yaw: number; pitch: number; f: number; aspect: number; ox: number; oy: number };

/** A cloud on the graphics card. */
export type Loaded = { points: WebGLBuffer; solids: WebGLBuffer | null; boxes: number };

type Program = { p: WebGLProgram; shaders: WebGLShader[]; u: Record<string, WebGLUniformLocation | null> };
type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; rb: WebGLRenderbuffer | null; w: number; h: number };

const FLOATS: [string, keyof Look][] = [
  ["uP", "p"], ["uSoft", "soft"], ["uMode", "mode"], ["uLamp", "lamp"], ["uTime", "time"], ["uFlat", "flat"], ["uFog", "fog"],
  ["uBlur", "blur"], ["uSharp", "sharp"], ["uMost", "most"], ["uReplay", "replay"], ["uPlayed", "played"], ["uMask", "mask"]
];
const PAIRS: [string, keyof Look][] = [["uM", "mouse"], ["uL", "light"], ["uSweep", "sweep"], ["uPick", "pick"], ["uRest", "rest"]];
const TRIPLES: [string, keyof Look][] = [["uR", "ring"], ["uF", "focus"]];

/** Draws one cloud turning into another with the browser's own WebGL2. */
export class Renderer {
  private gl: WebGL2RenderingContext;
  private programs!: { dots: Program; solid: Program; shrink: Program; blur: Program; join: Program };
  private targets: { main: Target; a: Target; b: Target; c: Target; d: Target } | null = null;
  private ways!: WebGLTexture;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private checked = false;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.setup();
  }

  /** Also after the graphics card was lost. */
  setup() {
    const gl = this.gl;
    this.targets = null;
    this.checked = false;
    this.programs = {
      dots: this.program(DOTS_VS, DOTS_FS), solid: this.program(SOLID_VS, SOLID_FS),
      shrink: this.program(SCREEN_VS, SHRINK_FS), blur: this.program(SCREEN_VS, BLUR_FS), join: this.program(SCREEN_VS, JOIN_FS)
    };
    /* it has a place of its own, which nothing else is put in */
    this.ways = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.ways);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, ACROSS, DOWN);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    gl.clearColor(...INK, 1);
    gl.blendEquation(gl.MAX);
    gl.depthFunc(gl.LEQUAL);
  }

  /** Hands the source over and asks nothing back, so the browser can compile while the page goes on. */
  private program(vertex: string, fragment: string): Program {
    const gl = this.gl, p = gl.createProgram()!, shaders: WebGLShader[] = [];
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
      shaders.push(s);
    }
    gl.linkProgram(p);
    return { p, shaders, u: {} };
  }

  get compiled() {
    const { gl, parallel } = this;
    return !parallel || Object.values(this.programs).every(({ p }) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR));
  }

  private check() {
    const gl = this.gl;
    for (const { p, shaders, u } of Object.values(this.programs)) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(p) || "The shaders did not link");
      }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(p, i)!;
        u[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
      }
    }
    this.checked = true;
  }

  load(points: Float32Array, solids: number[]): Loaded {
    const gl = this.gl;
    const put = (data: Float32Array) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    return { points: put(points), solids: solids.length ? put(new Float32Array(solids)) : null, boxes: solids.length / 8 };
  }

  free(v: Loaded) {
    this.gl.deleteBuffer(v.points);
    if (v.solids) this.gl.deleteBuffer(v.solids);
  }

  private target(w: number, h: number, depth = false): Target {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb: WebGLRenderbuffer | null = null;
    if (depth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    return { tex, fb, rb, w, h };
  }

  private dropTargets() {
    const gl = this.gl;
    for (const t of Object.values(this.targets ?? {})) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fb);
      if (t.rb) gl.deleteRenderbuffer(t.rb);
    }
    this.targets = null;
  }

  /** The full picture, plus two smaller pairs for the tight and the wide glow. */
  private fit() {
    const { width: w, height: h } = this.canvas;
    if (this.targets?.main.w === w && this.targets.main.h === h) return this.targets;
    this.dropTargets();
    const part = (n: number) => this.target(Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n)));
    return (this.targets = { main: this.target(w, h, true), a: part(4), b: part(4), c: part(12), d: part(12) });
  }

  private camera(u: Program["u"], c: Camera, s: Look) {
    const gl = this.gl;
    gl.uniform4fv(u.uSpin, s.spin);
    gl.uniform4fv(u.uUnit, s.units);
    gl.uniform4f(u.uT, ...c.t, c.dist);
    gl.uniform4f(u.uK, c.yaw, c.pitch, c.f, c.aspect);
    gl.uniform2f(u.uOff, c.ox, c.oy);
    gl.uniform1f(u.uOpen, s.open);
  }

  private pass(prog: Program, from: Target, to: Target, x: number, y: number, cut?: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, to.w, to.h);
    gl.useProgram(prog.p);
    gl.bindTexture(gl.TEXTURE_2D, from.tex);
    gl.uniform2f(prog.u.uD, x, y);
    if (cut !== undefined) gl.uniform1f(prog.u.uCut, cut);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  draw(A: Loaded, B: Loaded, count: number, c: Camera, s: Look) {
    const { gl, canvas } = this;
    if (gl.isContextLost()) return;
    if (!this.checked) this.check();
    const T = this.fit(), { dots, solid, shrink, blur, join } = this.programs;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.main.fb);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const grow = Math.min(1, s.settled * 1.6);
    if ((s.p >= 1 || s.soft) && B.solids && grow > 0) {
      gl.useProgram(solid.p);
      this.camera(solid.u, c, s);
      gl.uniform1f(solid.u.uGrow, grow);
      gl.uniform1f(solid.u.uReplay, s.replay);
      gl.colorMask(false, false, false, false);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.solids);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, B.boxes);
      for (const i of [0, 1]) gl.vertexAttribDivisor(i, 0);
      gl.colorMask(true, true, true, true);
    }

    gl.depthMask(false);
    gl.useProgram(dots.p);
    const u = dots.u;
    this.camera(u, c, s);
    gl.uniform1f(u.uH, canvas.height);
    gl.uniform1i(u.uMaskKind, s.maskKind);
    for (const [k, v] of FLOATS) gl.uniform1f(u[k], s[v] as number);
    for (const [k, v] of PAIRS) gl.uniform2fv(u[k], s[v] as [number, number]);
    for (const [k, v] of TRIPLES) gl.uniform3fv(u[k], s[v] as [number, number, number]);
    gl.uniform1uiv(u.uLit, s.lit);
    gl.uniform1i(u.uWays, 3);
    if (s.ways) {
      gl.activeTexture(gl.TEXTURE3);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ACROSS, DOWN, gl.RED, gl.FLOAT, s.ways);
      gl.activeTexture(gl.TEXTURE0);
    }
    [A, A, B, B].forEach((v, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, v.points);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, (i % 2) * 16);
    });
    gl.drawArrays(gl.POINTS, 0, count);
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    this.pass(shrink, T.main, T.a, 1 / T.main.w, 1 / T.main.h, 0.2);
    this.pass(shrink, T.a, T.c, 0.75 / T.a.w, 0.75 / T.a.h, 0);
    for (const [p, q] of [[T.a, T.b], [T.c, T.d]]) {
      for (let k = 1; k <= 2; k++) {
        this.pass(blur, p, q, k / p.w, 0);
        this.pass(blur, q, p, 0, k / p.h);
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(join.p);
    ([["uS", T.main], ["uG", T.a], ["uW", T.c]] as const).forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform1i(join.u[name], i);
    });
    gl.uniform1f(join.u.uGlow, s.glow);
    gl.uniform1f(join.u.uSplit, s.split);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  close() {
    this.dropTargets();
    this.gl.deleteTexture(this.ways);
    for (const { p, shaders } of Object.values(this.programs)) {
      shaders.forEach((s) => this.gl.deleteShader(s));
      this.gl.deleteProgram(p);
    }
  }
}
