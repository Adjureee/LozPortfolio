import { clamp, Cloud, type Drawing, facing, KIND, mix, pack, rnd, type Scene } from "../engine/cloud";
import { CUP, type Letters, MOST, seat } from "../engine/letters";
import { crisp, looksLike, personIn, read, sample, soften } from "../engine/photo";

/** Traced on the owner's photo, which is counted as 900 wide: the middle of each finger from the tip down as x, y, half its width, and how far it comes forward. */
const FINGERS = [
  [[256, 208, 20, 58], [243, 285, 24, 50], [235, 350, 27, 36], [230, 430, 31, 14]],
  [[439, 160, 29, 74], [404, 235, 31, 64], [362, 315, 33, 46], [318, 395, 36, 18]],
  [[551, 165, 31, 70], [509, 235, 32, 60], [459, 302, 33, 44], [406, 385, 36, 18]],
  [[632, 260, 23, 52], [589, 315, 28, 46], [529, 385, 33, 34], [470, 445, 38, 14]],
  [[634, 607, 29, 96], [564, 638, 38, 78], [489, 680, 48, 50], [414, 700, 62, 18]],
  [[215, 740, 68, -6], [88, 884, 86, -120]]
];
const PALM = [[201, 420], [264, 410], [354, 405], [424, 430], [489, 470], [472, 545], [464, 590], [479, 630], [464, 730], [364, 770], [269, 775], [154, 740], [142, 640], [149, 560], [174, 480]];
/** The mounds and the hollow of an open palm: x, y, how wide, how high. */
const MOUNDS = [[410, 660, 74, 34], [205, 610, 74, 24], [232, 455, 34, 12], [318, 440, 36, 14], [402, 440, 36, 14], [455, 490, 30, 10], [318, 575, 62, -26]];
/** How bright that photo is in 8 by 8 fields. A photo that differs has another hand in another place. */
const LOOK = "89667376998dc4869bgifb98aekhh9babiijdababkkmiia7njhimquimdppnrut";

/** Whether this is the photo that the hand was traced on. */
export const isTraced = (photo: ImageBitmap) => looksLike(photo, LOOK);

/** How far a place on the photo stands out, or null beside the hand. */
function heightAt(x: number, y: number): number | null {
  let most: number | null = null;
  for (const f of FINGERS) for (let i = 1; i < f.length; i++) {
    const [ax, ay, ar, az] = f[i - 1], [bx, by, br, bz] = f[i], dx = bx - ax, dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), r = mix(ar, br, t), off = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (off < r) most = Math.max(most ?? -999, mix(az, bz, t) + Math.sqrt(r * r - off * off));
  }
  let inside = false, rim = 1e9;
  PALM.forEach(([ax, ay], i) => {
    const [bx, by] = PALM[(i + 1) % PALM.length], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    if (ay > y !== by > y && x < ax + (dx * (y - ay)) / dy) inside = !inside;
    rim = Math.min(rim, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  });
  if (!inside) return most;
  const R = 58, k = 1 - Math.min(rim, R) / R;
  return Math.max(most ?? -999, R * Math.sqrt(1 - k * k) + MOUNDS.reduce((h, [mx, my, wide, high]) => h + high * Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / (wide * wide)), 0));
}

const W = 104, AHEAD = 20;

/** The raised hand of the photo, round and in front, with the lines of the palm, and a place in it for each letter of a message. Whoever holds it up is only a shadow behind. */
export function* hand(photo: ImageBitmap, across: number, letters: Letters): Drawing<Scene> {
  const cloud = new Cloud(), n = Math.round(across * 1.12), s = W / n, unit = W / 900, { tone, rgb } = sample(photo, n, n);
  const on = new Float32Array(n * n), raw = new Float32Array(n * n);
  for (let i = 0; i < on.length; i++) { if (i % n === 0) yield; const h = heightAt((((i % n) + 0.5) / n) * 900, ((Math.floor(i / n) + 0.5) / n) * 900); /* skin is never white: that is the shirt */ if (h !== null && rgb[i * 3] - rgb[i * 3 + 2] > 0.1) { on[i] = 1; raw[i] = h; } }
  /* the parts grow into each other */
  let high = raw;
  for (const r of [Math.round(n / 70), Math.round(n / 110)]) { yield; const w = soften(on, n, n, r); high = soften(high.map((v, i) => v * on[i]), n, n, r).map((v, i) => v / Math.max(w[i], 1e-3)); }
  yield;
  const skin = crisp(tone, n, n, Math.round(n / 26), 0), mean = soften(tone.map((v, i) => v * on[i]), n, n, Math.round(n / 26)), full = soften(on, n, n, Math.round(n / 26));
  /* what is darker than the skin around it is a line in the palm or a joint */
  const line = skin.map((v, i) => (on[i] ? clamp(v - mean[i] / Math.max(full[i], 1e-3), -0.3, 0.05) : 0));
  const at = (x: number, y: number, or: number) => { const i = clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1); return on[i] ? high[i] + line[i] * 46 : or; };

  for (let y = 0; y < n; y++) { yield; for (let x = 0; x < n; x++) {
    const i = y * n + x;
    if (!on[i]) continue;
    const u = (x + 0.5) / n, v = (y + 0.5) / n, h = at(x, y, 0), step = 900 / n;
    /* beside the hand it falls away steeply */
    const dx = (at(x + 1, y, h - step * 2.4) - at(x - 1, y, h - step * 2.4)) / (2 * step), dy = (at(x, y + 1, h - step * 2.4) - at(x, y - 1, h - step * 2.4)) / (2 * step), len = Math.hypot(dx, dy, 1);
    const arm = clamp((1 - v) * 7, 0, 1) * clamp(u * 9 + 0.1, 0, 1), tones = clamp(0.8 + line[i] * 2.6, 0.2, 1) * arm;
    cloud.add((u - 0.5) * W, (0.5 - v) * W, AHEAD + h * unit, (s * 0.96) / Math.sqrt(Math.max(tones, 0.14)), tones, KIND.still, -1, facing(-dx / len, dy / len));
    /* the side of it, seen when it is turned */
    if (Math.hypot(dx, dy) > 0.95 && !(on[i - 1] && on[i + 1] && on[i - n] && on[i + n]))
      for (let k = 1; k < 6; k++) cloud.add((u - 0.5) * W, (0.5 - v) * W, AHEAD + h * unit - k * s * 1.3, s, 0.5 * arm * (1 - k * 0.14), KIND.still, -1, facing((-dx / len) * 1.2, (dy / len) * 1.2));
  } }

  /* the letters, on their page over the palm */
  for (let i = 0; i < MOST; i++) { const [x, y] = seat(i); cloud.add(CUP[0] + x, CUP[1] + y, CUP[2], 0.68, 1, KIND.letter, i, pack([1, mix(0.8, 0.92, rnd(i, 11)), mix(0.5, 0.74, rnd(i, 11))])); }

  /* the person, far behind and almost dark */
  yield;
  const m = Math.round(across * 0.62), d = W / m, { tone: far } = sample(photo, m, m);
  yield;
  const { size, mask } = personIn(photo);
  yield;
  for (let i = 0; i < m * m; i++) {
    const u = ((i % m) + 0.5) / m, v = (Math.floor(i / m) + 0.5) / m, who = read(mask, size, size, u, v), side = clamp(Math.min(u, 1 - u) * 6, 0, 1) * clamp((1 - v) * 6, 0, 1) * clamp(v * 8, 0, 1);
    const t = (0.05 + 0.2 * far[i]) * side * (0.25 + 0.75 * who);
    if (t > 0.02) cloud.add((u - 0.5) * W, (0.5 - v) * W, -16 + who * 6 - (1 - who) * 12 * rnd(i, 8), (d * 0.62) / Math.sqrt(Math.max(t, 0.05)), t);
  }
  for (let i = 0; i < across * 4; i++) cloud.add((rnd(i) - 0.5) * 200, (rnd(i, 2) - 0.5) * 130, -60 + rnd(i, 3) * 130, 0.36 + rnd(i, 6) * 0.24, 0.1 + rnd(i, 4) ** 3 * 0.5, KIND.dust);
  return { key: "hand", cloud, w: 92, h: 96, target: [-6, 0, 8], yaw: 0, pitch: 0, mode: 0, glow: 0.34, sway: 1.6, lamp: true, blur: 0.5, orbit: 0.62, moves: letters, ways: letters.ways };
}
