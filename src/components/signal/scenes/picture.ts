import { clamp, Cloud, KIND, mix, pack, rnd, type Scene } from "../engine/cloud";
import { crisp, sample, stretch } from "../engine/photo";

/** The size a photo takes in the scene, whatever its shape. */
const sizeOf = (aspect: number) => (aspect > 1.55 ? [150, 150 / aspect] : [97 * aspect, 97]);

/** A screenshot or photo as a standing sheet of light, with its reflection on the ground. */
export function picture(key: string, photo: HTMLImageElement, across: number): Scene {
  const cloud = new Cloud(), aspect = clamp(photo.naturalWidth / photo.naturalHeight, 0.4, 3.2), [W, H] = sizeOf(aspect);
  const s = 150 / across, n = Math.round(W / s), m = Math.round(H / s), { tone, rgb } = sample(photo, n, m), full = stretch(tone), sharp = crisp(full, n, m, 3, 0.7);
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, t = 0.06 + sharp[i] * 0.72, top = Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 0.12);
    /* its own colours, held back towards steel */
    const hue = pack([0, 1, 2].map((k) => mix([0.86, 0.9, 0.96][k], rgb[i * 3 + k] / top, 0.52)) as [number, number, number]);
    const px = (x + 0.5) * s - W / 2, py = H / 2 - (y + 0.5) * s;
    cloud.add(px, py, full[i] * 2.4, (s * 0.84) / Math.sqrt(Math.max(t, 0.16)), t, KIND.still, -1, hue);
    if (y > m * 0.62 && (x + y) % 2) cloud.add(px, -H - 6 - py, 0, s * 0.9, t * 0.34 * ((y / m - 0.62) / 0.38) ** 1.4, KIND.water, -1, hue);
  }
  /* a hairline around it and a tick on each corner */
  const a = W / 2 + 1.6, b = H / 2 + 1.6;
  for (const [x0, y0, x1, y1] of [[-a, b, a, b], [a, b, a, -b], [a, -b, -a, -b], [-a, -b, -a, b]]) cloud.line([x0, y0, 0], [x1, y1, 0], 0.5, 0.26, 0.4);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    cloud.line([sx * (a + 1.4), sy * (b + 1.4), 0], [sx * (a - 5), sy * (b + 1.4), 0], 0.36, 0.42, 0.95);
    cloud.line([sx * (a + 1.4), sy * (b + 1.4), 0], [sx * (a + 1.4), sy * (b - 5), 0], 0.36, 0.42, 0.95);
  }
  for (let i = 0; i < 700; i++) cloud.add((rnd(i) - 0.5) * 230, (rnd(i, 2) - 0.5) * 130, -70 + rnd(i, 3) * 120, 0.34 + rnd(i, 6) * 0.24, 0.1 + rnd(i, 4) ** 3 * 0.45, KIND.dust);
  return { key, cloud, w: W + 14, h: H * 1.2 + 9, target: [0, -H * 0.07, 0], yaw: 0, pitch: 0, mode: 0, glow: 0.4, sway: 0.8, blur: 0.4, plane: [W, H] };
}

/** Nothing but dust, while there is no picture to show. */
export function quiet(): Scene {
  const cloud = new Cloud();
  for (let i = 0; i < 1600; i++) cloud.add((rnd(i) - 0.5) * 260, (rnd(i, 2) - 0.5) * 150, -90 + rnd(i, 3) * 170, 0.34 + rnd(i, 6) * 0.3, 0.1 + rnd(i, 4) ** 2 * 0.6, KIND.dust);
  return { key: "quiet", cloud, w: 150, h: 97, target: [0, 0, 0], yaw: 0, pitch: 0, mode: 0, glow: 0.5, sway: 1, blur: 0.5 };
}
