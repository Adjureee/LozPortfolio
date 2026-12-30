import { mix, type Cloud, type Vec3 } from "../engine/cloud";
import { lettering } from "../engine/photo";

/** Puts one light on a flat front: u along it, v up, out towards the viewer. */
export type Dot = (u: number, v: number, out: number, cell: number, tone: number, hue?: number) => void;

/** The outline of a panel that stands on v0 and is 2w wide. */
export const edge = (dot: Dot, w: number, v0: number, v1: number, out: number, step: number, cell: number, tone: number, hue = 0) => {
  const nu = Math.max(1, Math.round((w * 2) / step)), nv = Math.max(1, Math.round((v1 - v0) / step));
  for (let i = 0; i <= nu; i++) { const u = -w + (w * 2 * i) / nu; dot(u, v0, out, cell, tone, hue); dot(u, v1, out, cell, tone, hue); }
  for (let j = 1; j < nv; j++) { const v = v0 + ((v1 - v0) * j) / nv; dot(-w, v, out, cell, tone, hue); dot(w, v, out, cell, tone, hue); }
};
export const circle = (dot: Dot, u: number, v: number, r: number, out: number, step: number, cell: number, tone: number, hue = 0) => {
  const n = Math.max(6, Math.round((r * Math.PI * 2) / step));
  for (let i = 0; i < n; i++) dot(u + Math.cos((i / n) * Math.PI * 2) * r, v + Math.sin((i / n) * Math.PI * 2) * r, out, cell, tone, hue);
};
export const rule = (dot: Dot, u0: number, v0: number, u1: number, v1: number, out: number, step: number, cell: number, tone: number, hue = 0) => {
  const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / step));
  for (let i = 0; i <= n; i++) dot(mix(u0, u1, i / n), mix(v0, v1, i / n), out, cell, tone, hue);
};
/** Words as large as fits on a panel of w by h around (u, v), `fine` lights to a unit. */
export const sign = (dot: Dot, text: string, font: string, u: number, v: number, w: number, h: number, out: number, fine: number, lines: number, tone: number, hue = 0) => {
  const n = Math.round(w * fine), m = Math.round(h * fine), words = lettering(text, n, m, font, lines), s = w / n;
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const t = words[y * n + x];
    if (t > 0.25) dot(u + (x + 0.5) * s - w / 2, v + h / 2 - (y + 0.5) * s, out, s * 0.96, tone * (0.3 + 0.7 * Math.min(1, t * 1.3)), hue);
  }
};
/** A pipe or tube seen in the round: lines along it, bright on top. */
export const pipe = (cloud: Cloud, p: Vec3, q: Vec3, r: number, step: number, cell: number, tone: number, hue = 0, rows = 8) => {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], long = Math.hypot(...d) || 1, up = Math.abs(d[1]) / long > 0.9;
  /* two directions across the pipe */
  const a: Vec3 = up ? [1, 0, 0] : [0, 1, 0], b: Vec3 = [(d[1] * a[2] - d[2] * a[1]) / long, (d[2] * a[0] - d[0] * a[2]) / long, (d[0] * a[1] - d[1] * a[0]) / long];
  for (let k = 0; k < rows; k++) {
    const t = (k / rows) * Math.PI * 2, s = Math.sin(t) * r, c = Math.cos(t) * r, o: Vec3 = [a[0] * s + b[0] * c, a[1] * s + b[1] * c, a[2] * s + b[2] * c];
    cloud.line([p[0] + o[0], p[1] + o[1], p[2] + o[2]], [q[0] + o[0], q[1] + o[1], q[2] + o[2]], step, cell, tone * (0.45 + 0.55 * Math.max(0, up ? o[2] / r : o[1] / r)), 0, -1, hue);
  }
};
