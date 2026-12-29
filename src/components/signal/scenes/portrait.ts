import { clamp, Cloud, KIND, rnd, type Scene } from "../engine/cloud";
import { crisp, personIn, read, sample, SKIN, soften, stretch } from "../engine/photo";

const W = 104;

/** A face in relief: the person stands in front, what was behind them falls back out of focus. */
export function portrait(photo: HTMLImageElement, across: number): Scene {
  const cloud = new Cloud(), n = across, s = W / n, { tone } = sample(photo, n, n, SKIN);
  const { size, mask } = personIn(photo);
  /* the wider the body at a point, the further it comes forward, like something blown up from its outline */
  const near = soften(mask, size, size, 3), wide = soften(mask, size, size, 11);
  const full = stretch(tone).map((v) => v ** 0.62), sharp = crisp(full, n, n, Math.round(n / 48), 0.55), calm = soften(full, n, n, Math.max(1, Math.round(n / 90)));
  const g = (x: number, y: number) => calm[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)], reach = Math.max(2, Math.round(n / 70));

  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n, v = (y + 0.5) / n, i = y * n + x, on = read(mask, size, size, u, v), body = read(near, size, size, u, v) * 0.45 + read(wide, size, size, u, v) * 0.55;
    const side = clamp(Math.min(u, 1 - u) * 9, 0, 1) * clamp((1 - v) * 8, 0, 1) * clamp(v * 14, 0, 1);
    /* light from behind draws the outline, so dark hair still stands out from the dark */
    const back = on > 0.5 ? clamp((1 - read(near, size, size, u, v)) * 2.6 - 0.3, 0, 1) * (0.55 + 0.45 * rnd(i, 9)) * clamp((0.6 - v) * 6, 0, 1) : 0;
    const lit = sharp[i], bright = Math.min(0.92, Math.max((lit > 0.66 ? 0.66 + (lit - 0.66) * 0.7 : lit) + 0.03, back * 0.86));
    /* the edges of the person that catch the light: which side is dark, and how sharply */
    const dx = g(x + reach, y) - g(x - reach, y), dy = g(x, y + reach) - g(x, y - reach);
    const rim = on > 0.6 && side > 0.9 ? clamp((Math.hypot(dx, dy) - 0.14) * 2.6, 0, 0.94) * clamp((g(x, y) - 0.3) * 4, 0, 1) : 0;
    const depth = on * (9 * Math.sqrt(clamp(body, 0, 1)) - 3 + 9 * Math.exp(-((u - 0.48) ** 2 * 26 + (v - 0.4) ** 2 * 18)) + calm[i] * 3) - (1 - on) * (18 + 10 * rnd(i, 8));
    cloud.add((u - 0.5) * W, (0.5 - v) * W, depth, (s * 0.94) / Math.sqrt(Math.max(bright, 0.12)), bright * side * (0.14 + 0.86 * on), KIND.still, rim < 0.03 ? -1 : -1 - (dx > 0 ? 0 : 0.5) - rim / 2);
  }
  /* dust, some of it right in front of the lens */
  for (let i = 0; i < across * 4; i++) cloud.add((rnd(i) - 0.5) * 200, (rnd(i, 2) - 0.5) * 130, -60 + rnd(i, 3) * 130, 0.36 + rnd(i, 6) * 0.24, 0.1 + rnd(i, 4) ** 3 * 0.5, KIND.dust);
  return { key: "portrait", cloud, w: 98, h: 97, target: [0, 1, 0], yaw: 0, pitch: 0, mode: 0, glow: 0.34, sway: 1.15, lamp: true, blur: 0.5, plane: [W, W] };
}
