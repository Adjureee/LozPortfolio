import { clamp } from "./cloud";

/** A photo sampled on a grid: brightness 0 to 1 and the colour of each point. */
export type Grid = { n: number; m: number; tone: Float32Array; rgb: Float32Array };

let pad: HTMLCanvasElement | null = null;

const EYE = [0.3, 0.59, 0.11];

export function sample(image: CanvasImageSource & { width: number; height: number }, n: number, m: number, weigh = EYE): Grid {
  pad ??= document.createElement("canvas");
  pad.width = n;
  pad.height = m;
  const c = pad.getContext("2d", { willReadFrequently: true })!;
  c.imageSmoothingQuality = "high";
  /* shrink in halves, so a large photo stays clean at the size of the dots; in plain memory, since reading it back from the graphics card makes the page wait */
  let from: CanvasImageSource & { width: number; height: number } = image, w = image.width, h = image.height;
  while (w > n * 2.4 && h > m * 2.4) {
    const half = document.createElement("canvas");
    half.width = w = Math.round(w / 2);
    half.height = h = Math.round(h / 2);
    half.getContext("2d", { willReadFrequently: true })!.drawImage(from, 0, 0, w, h);
    from = half;
  }
  const s = Math.max(n / w, m / h);
  c.drawImage(from, (n - w * s) / 2, 0, w * s, h * s);
  const d = c.getImageData(0, 0, n, m).data, tone = new Float32Array(n * m), rgb = new Float32Array(n * m * 3);
  for (let i = 0; i < tone.length; i++) {
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = d[i * 4 + k] / 255;
    tone[i] = rgb[i * 3] * weigh[0] + rgb[i * 3 + 1] * weigh[1] + rgb[i * 3 + 2] * weigh[2];
  }
  return { n, m, tone, rgb };
}

/** Whether this is the square photo that something was traced on, at any size or quality. `look` is how bright that one is in 8 by 8 fields. */
export function looksLike(photo: CanvasImageSource & { width: number; height: number }, look: string): boolean {
  if (Math.abs(photo.width / photo.height - 1) > 0.02) return false;
  const { tone } = sample(photo, 8, 8);
  return tone.reduce((sum, v, i) => sum + Math.abs(v - parseInt(look[i], 36) / 35), 0) / 64 < 0.045;
}

/** Words drawn as large as fits on a grid, on up to `most` lines. */
export function lettering(text: string, n: number, m: number, font: string, most: number): Float32Array {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  c.canvas.width = n;
  c.canvas.height = m;
  c.font = `600 100px ${font}`;
  /* a break after a dash too, so repository-names can wrap */
  const parts = text.split(/(?<=[\s-])/), wide = parts.map((p) => c.measureText(p).width / 100);
  let size = m * 0.86, lines: string[] = [];
  for (; size > 4; size *= 0.94) {
    lines = [];
    let room = 0;
    parts.forEach((part, i) => {
      room -= wide[i] * size;
      if (lines.length && room >= 0) lines[lines.length - 1] += part;
      else { lines.push(part); room = n * 0.94 - wide[i] * size; }
    });
    if (lines.length <= most && lines.length * size < m && wide.every((w) => w * size < n * 0.94)) break;
  }
  c.font = `600 ${size}px ${font}`;
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  lines.forEach((l, i) => c.fillText(l.trim(), n / 2, m / 2 + (i - (lines.length - 1) / 2) * size + size * 0.04));
  const d = c.getImageData(0, 0, n, m).data;
  return Float32Array.from({ length: n * m }, (_, i) => d[i * 4 + 3] / 255);
}

/** The mean around every point, at the same cost for any radius. */
export function soften(v: Float32Array, n: number, m: number, r: number): Float32Array {
  const pass = (src: Float32Array, len: number, rows: number, step: number, row: number) => {
    const out = new Float32Array(src.length);
    for (let j = 0; j < rows; j++) {
      const o = j * row;
      let sum = 0, count = 0;
      for (let i = 0; i < Math.min(r, len); i++) { sum += src[o + i * step]; count++; }
      for (let i = 0; i < len; i++) {
        if (i + r < len) { sum += src[o + (i + r) * step]; count++; }
        if (i - r - 1 >= 0) { sum -= src[o + (i - r - 1) * step]; count--; }
        out[o + i * step] = sum / count;
      }
    }
    return out;
  };
  return pass(pass(v, n, m, 1, n), m, n, n, 1);
}

/** Uses the full range from dark to bright, ignoring the odd extreme point. */
export function stretch(v: Float32Array): Float32Array {
  const sorted = Float32Array.from(v).sort(), lo = sorted[Math.floor(v.length * 0.01)], hi = sorted[Math.floor(v.length * 0.99)];
  return v.map((x) => clamp((x - lo) / (hi - lo || 1), 0, 1));
}

/** Local contrast: eyes, hair and folds stay readable when a face is only dots. */
export function crisp(v: Float32Array, n: number, m: number, r: number, k: number): Float32Array {
  const mean = soften(v, n, m, r);
  return v.map((x, i) => clamp(x + k * (x - mean[i]), 0.03, 1));
}

/**
 * Finds the person in a head and shoulders photo: 1 on the person, 0 behind them. It starts from where a
 * person usually is and lets the colours of the photo correct that. When the result makes no sense, the start is kept.
 */
export function personIn(photo: CanvasImageSource & { width: number; height: number }): { size: number; mask: Float32Array } {
  const size = 104, { rgb } = sample(photo, size, size), cells = 12;
  const smooth = (v: number) => { const k = clamp(v, 0, 1); return k * k * (3 - 2 * k); };
  const start = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = Math.abs((x + 0.5) / size - 0.48), v = (y + 0.5) / size;
    const head = smooth((1.18 - Math.hypot(u / 0.235, (v - 0.37) / 0.31)) * 2.2), body = smooth((0.13 + (v - 0.6) * 1.5 - u) * 7) * smooth((v - 0.58) * 14);
    start[y * size + x] = Math.max(head, body);
  }
  const bin = (i: number) => {
    const [r, g, b] = [0, 1, 2].map((k) => Math.min(cells - 1, Math.floor(rgb[i * 3 + k] * cells)));
    return (r * cells + g) * cells + b;
  };
  let mask = start;
  for (let turn = 0; turn < 4; turn++) {
    const front = new Float32Array(cells ** 3).fill(0.4), back = new Float32Array(cells ** 3).fill(0.4);
    let all = 0, rest = 0;
    for (let i = 0; i < mask.length; i++) { front[bin(i)] += mask[i]; back[bin(i)] += 1 - mask[i]; all += mask[i]; rest += 1 - mask[i]; }
    const next = new Float32Array(mask.length);
    for (let i = 0; i < mask.length; i++) {
      const f = front[bin(i)] / all, b = back[bin(i)] / rest, p = clamp(start[i], 0.04, 0.96);
      next[i] = (f ** 1.1 * p) / (f ** 1.1 * p + b ** 1.1 * (1 - p));
    }
    mask = soften(next, size, size, 1).map((v) => smooth((v - 0.5) * 2.4 + 0.5));
  }
  /* only the part that holds together with the middle of the picture, without holes */
  const spread = (seeds: number[], open: (i: number) => boolean) => {
    const seen = new Uint8Array(mask.length), queue = seeds.filter(open);
    queue.forEach((i) => (seen[i] = 1));
    while (queue.length) {
      const i = queue.pop()!, x = i % size;
      for (const j of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size]) if (j >= 0 && j < mask.length && !seen[j] && open(j)) { seen[j] = 1; queue.push(j); }
    }
    return seen;
  };
  const centre = Array.from({ length: 24 }, (_, k) => (Math.round(size * 0.3) + k) * size + Math.round(size * 0.48));
  const person = spread(centre, (i) => mask[i] > 0.5);
  const edge = Array.from({ length: size }, (_, k) => [k, k * size, k * size + size - 1]).flat();
  const outside = spread(edge, (i) => !person[i]);
  const solid = soften(Float32Array.from(outside, (v) => 1 - v), size, size, 1);
  const share = solid.reduce((a, b) => a + b, 0) / solid.length;
  return { size, mask: share > 0.2 && share < 0.85 ? solid : start };
}

/** Reads a small grid at any place in between. */
export function read(v: Float32Array, n: number, m: number, u: number, w: number): number {
  const x = clamp(u * n - 0.5, 0, n - 1), y = clamp(w * m - 0.5, 0, m - 1), i = Math.min(n - 2, Math.floor(x)), j = Math.min(m - 2, Math.floor(y)), a = x - i, b = y - j;
  return (v[j * n + i] * (1 - a) + v[j * n + i + 1] * a) * (1 - b) + (v[(j + 1) * n + i] * (1 - a) + v[(j + 1) * n + i + 1] * a) * b;
}
