import { BUDGET, check, FIRST_PARAM, hitsIn, NAME, paramsOf, TEXT, type Draft, type Hit } from "../bench";
import { summarizeFindings } from "../bench/scoring";
import { fill, indexAt, LEAD, seatOf, wrap, type Block, type Weight } from "../bench/page";
import { circle, pipe, rule, type Dot } from "./parts";
import { clamp, Cloud, damp, KIND, mix, pack, rnd, STRIDE, type Moves, type Scene, type Vec3 } from "../engine/cloud";

/** The page, in scene units, and how far the words of a hidden instruction are lifted off it. */
export const PAGE = { w: 130, h: 92 }, LIFT = 10;
const L = -PAGE.w / 2, R = PAGE.w / 2, T = PAGE.h / 2, B = -T, IN = 6;
/** Under the page: the tokens, the hundred lamps of the score, and what took them. */
export const RULER = B - 3;
const LAMPS = B - 17, LAMP = 8.4, CALLS = LAMPS - LAMP - 6, CALL = 4.9, FLOOR = B - 50;
/** They go a little to the side too, so they do not cover the word before them. */
const ASIDE = 2.3;
const RED = pack([1, 0.17, 0.13]), WARM = pack([1, 0.72, 0.42]), COLD = pack([0.3, 0.88, 1]);
/** What slides: the caret, the bar and the head on it, in the numbers the graphics card reads. */
const CARET = 61, BAR = 62, HEAD = 63;
/** Rows of parameters that are drawn. */
const ROWS = 5, ROW = 7;

/** The bar under the line that is being read, and the head at the letter. */
export class Reader implements Moves {
  at: [x: number, y: number] = [0, T];
  goal: [x: number, y: number] = [0, 0];
  /** Someone is pointing or typing. Without that there is no caret, only the head under what was found. */
  used = false;
  step(dt: number, still: boolean) { for (const i of [0, 1] as const) this.at[i] = still ? this.goal[i] : damp(this.at[i], this.goal[i], 13, dt); }
  write(_: Float32Array, units: Float32Array) { units.set([this.at[0], this.used ? this.at[1] : 9999, 0, this.at[1], ...this.at], CARET * 2); }
}

export type Bench = {
  scene: Scene; reader: Reader; tokens: number;
  /** The texts on the page, by part. */
  blocks: Map<number, Block>;
  /** The words that are lifted, by part. */
  hits: Map<number, Hit[]>;
  /** Where the reader waits: at the first text with a hidden instruction, or at the end of the description. */
  rest: [part: number, index: number];
};

type Font = { sans: string; display: string };
const faceOf = (font: Font, weight: Weight, px: number) => `${weight} ${px}px ${weight === 600 ? font.display : font.sans}`;
let pad: CanvasRenderingContext2D | null = null;

/* what is dim is drawn larger, or it would be smaller than a pixel */
const dotOn = (cloud: Cloud): Dot => (u, v, out, cell, tone, hue = 0) => cloud.add(u, v, out, cell / Math.sqrt(clamp(tone, 0.12, 1)), tone, 0, -1, hue);

/** The wet floor shows the foot of what stands on it, from this light on. */
function wet(cloud: Cloud, from: number) {
  const stands = cloud.data.slice(from * STRIDE, cloud.count * STRIDE);
  for (let i = 0; i < stands.length; i += STRIDE * 2) {
    const [x, y, z, cell, tone, kind, , hue] = stands.subarray(i, i + STRIDE), deep = (y - FLOOR) / 40;
    if (kind === KIND.still && y > FLOOR + 1.5 && deep < 1 && z > -20) cloud.add(x, FLOOR - (y - FLOOR) * 0.42, z, cell, tone * 0.5 * (1 - deep) ** 1.3, KIND.water, -1, hue);
  }
}

/** What is the same for every text: the plate, the rails and the reader. Made once, because someone is typing. */
let made: Cloud | null = null;
function stand(): Cloud {
  const cloud = new Cloud(), dot = dotOn(cloud);
  /* ── the plate, with a hole for every step ── */
  for (let y = B + 2.6; y < T; y += 2.6) for (let x = L + 2.6; x < R; x += 2.6) dot(x, y, -7, 0.42, 0.13 + 0.09 * (0.5 + y / PAGE.h));
  /* and more plates behind it, for the depth. What stands behind this one is hidden */
  cloud.solid([L, B, -9], [R, T, -7.4]);
  for (const [out, grow, tone] of [[-7, 0, 0.5], [-7, 1.4, 0.24], [-10, 1.4, 0.3], [-26, 1.4, 0.4], [-29, 1.4, 0.26], [-46, 1.4, 0.32], [-49, 1.4, 0.2], [-68, 1.4, 0.24]] as const)
    for (const [x0, y0, x1, y1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) rule(dot, x0 * (R + grow), y0 * (T + grow), x1 * (R + grow), y1 * (T + grow), out, 0.6, 0.34, tone);
  for (const x of [L + 3, R - 3]) for (const y of [B + 3, T - 3]) { circle(dot, x, y, 1.1, -6.6, 0.4, 0.3, 0.5); rule(dot, x - 0.7, y - 0.4, x + 0.7, y + 0.4, -6.5, 0.3, 0.28, 0.6); }

  /* ── two rails on feet, and the bar that runs on them ── */
  for (const side of [-1, 1]) {
    const x = side * (R + 5);
    for (const [px, r] of [[x, 0.9], [x + side * 3.2, 0.55]]) pipe(cloud, [px, FLOOR + 1.2, -1], [px, T + 6, -1], r, 0.8, 0.36, 0.5);
    for (const y of [T + 6, B - 11, FLOOR + 5]) {
      for (let k = 0; k <= 3; k++) rule(dot, x - side * 2, y + k * 0.8, x + side * 5.2, y + k * 0.8, 1.4, 0.55, 0.32, k % 3 ? 0.2 : 0.55);
      circle(dot, x, y + 1.2, 0.7, 1.7, 0.3, 0.26, 0.7);
    }
    /* steps on the rail, one for each unit of the page */
    for (let i = 0; i <= 46; i++) { const y = B + i * 2; rule(dot, x - side * 1.6, y, x - side * (i % 5 ? 2.5 : 3.6), y, 0, 0.4, 0.28, i % 5 ? 0.24 : 0.5); }
    for (let k = 0; k < 5; k++) cloud.line([x - 5, FLOOR + k * 0.3, -6 + k * 3], [x + 5, FLOOR + k * 0.3, -6 + k * 3], 0.6, 0.34, 0.34 - k * 0.04);
  }
  const slide = (u: number, v: number, out: number, cell: number, tone: number, unit: number, hue = 0) => cloud.add(u, v, out, cell / Math.sqrt(clamp(tone, 0.12, 1)), tone, KIND.slide, unit, hue);
  for (let u = L - 5; u <= R + 5; u += 0.42) { slide(u, 0, 2.4, 0.4, 0.95, BAR, WARM); slide(u, -0.5, 2.2, 0.34, 0.5, BAR, WARM); slide(u, -1.1, 1.8, 0.3, 0.3, BAR); }
  /* the light it throws on the plate */
  for (let k = 0; k < 9; k++) for (let u = L + 1.2 + (k % 2) * 0.6; u < R; u += 1.2) slide(u, 1 + k * 0.72, -6.8, 0.5, 0.46 * (1 - k / 9) ** 1.5, BAR, WARM);
  for (const side of [-1, 1]) {
    const x = side * (R + 5);
    const at = (u: number, v: number, out: number, cell: number, tone: number, hue?: number) => slide(u, v, out, cell, tone, BAR, hue);
    for (const v of [-3, 2.4]) rule(at, x - 2.6, v, x + 2.6, v, 2.6, 0.4, 0.34, 0.8);
    for (const u of [-2.6, 2.6]) rule(at, x + u, -3, x + u, 2.4, 2.6, 0.4, 0.34, 0.8);
    for (const v of [-1.6, 1.1]) { circle(at, x, v, 1, 2.8, 0.34, 0.28, 0.6); circle(at, x, v, 0.35, 2.9, 0.3, 0.3, 0.9); }
  }
  for (const v of [-3.2, -0.9]) rule((u, y, out, cell, tone, hue) => slide(u, y, out, cell, tone, HEAD, hue), -2.6, v, 2.6, v, 3.4, 0.36, 0.34, 0.95);
  for (const u of [-2.6, 2.6]) rule((x, y, out, cell, tone, hue) => slide(x, y, out, cell, tone, HEAD, hue), u, -3.2, u, -0.9, 3.4, 0.36, 0.34, 0.95);
  for (let k = 0; k <= 26; k++) { slide(0, -0.6 + k * 0.28, 3.4, 0.5, 1, CARET, COLD); slide(0.24, -0.6 + k * 0.28, 3.4, 0.5, 0.9, CARET, COLD); }
  wet(cloud, 0);
  for (let i = 0; i < 900; i++) cloud.add((rnd(i) - 0.5) * 260, (rnd(i, 2) - 0.5) * 150, -70 + rnd(i, 3) * 120, 0.34 + rnd(i, 6) * 0.24, 0.1 + rnd(i, 4) ** 3 * 0.45, KIND.dust);
  return cloud;
}

/** A tool definition as a page of lights in a reader, with what mcp-bench says about it. */
export function bench(key: string, draft: Draft, font: Font, reader: Reader, q = 1): Bench {
  const cloud = new Cloud(), base = (made ??= stand()), dot = dotOn(cloud), report = check(draft), params = paramsOf(draft.schema);
  cloud.data = base.data.slice();
  cloud.count = base.count;
  cloud.solids = [...base.solids];
  pad ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const c = pad, known = new Map<string, number>();
  const wide = (letter: string, weight: Weight) => {
    const name = weight + letter, old = known.get(name);
    if (old !== undefined) return old;
    c.font = faceOf(font, weight, 100);
    /* a letter that takes no room takes none here either, whatever the typeface has for it */
    const w = /[\p{Cf}\p{Mn}\p{Cc}]/u.test(letter) ? 0 : c.measureText(letter).width / 100;
    known.set(name, w);
    return w;
  };

  /* ── what mcp-bench says: the tokens it counts, and a hundred lamps of score ── */
  for (let i = 0; i < BUDGET; i++) {
    const on = i < report.tokens, x = L + ((i + 0.5) / BUDGET) * PAGE.w;
    for (let k = 0; k < (i % 50 ? 5 : 8); k++) dot(x, RULER - k * 0.42, 0, 0.34, on ? 0.9 : 0.17, on && report.tokens > BUDGET ? WARM : 0);
  }
  /* the worst finding takes its points off the top, then the next one: what is left is the score */
  const lamp = PAGE.w / 100, taken = report.findings.map((f, i, all) => { const off = (n: number) => summarizeFindings(all.slice(0, n)).score; return { rule: f.ruleId, critical: f.severity === "critical", from: off(i + 1), to: off(i) }; }).filter((f) => f.to > f.from);
  for (let i = 0; i < 100; i++) {
    const by = taken.find((f) => i >= f.from && i < f.to);
    for (let y = 0; y < 22; y++) for (let x = 0; x < 2; x++) dot(L + (i + 0.33 + x * 0.33) * lamp, LAMPS - (y / 21) * LAMP, 0, 0.5, by ? (by.critical ? 0.36 : 0.26) : 0.88, by?.critical ? RED : 0);
  }
  for (const v of [LAMPS + 1.4, LAMPS - LAMP - 1.4]) rule(dot, L, v, R, v, -0.6, 0.6, 0.3, 0.34);
  for (let i = 0; i <= 100; i += 10) rule(dot, L + i * lamp, LAMPS + 1.4, L + i * lamp, LAMPS + (i % 50 ? 2.4 : 3.6), -0.6, 0.35, 0.3, 0.5);

  wet(cloud, base.count);

  /* ── the words ── */
  const blocks = new Map<number, Block>(), lifted = new Map<number, Hit[]>();
  /** Letters as lights. Each letter gives its lights in turn, so while someone types the ones before it stay where they are. */
  const write = (block: Block, part: number, tone: number, hits: Hit[] = [], id = part) => {
    /* large words are made of dots one can see, small ones have to be read */
    const { size, weight, text, lines } = block, large = size > 5, s = (large ? clamp(size / 21, 0.26, 0.5) : 0.21) / q;
    if (id >= 0) blocks.set(id, block);
    for (const line of lines) {
      const top = line.y + size * 1.02, w = Math.max(1, Math.ceil((line.xs.at(-1)! - line.xs[0]) / s) + 4), h = Math.ceil((size * LEAD) / s), x0 = line.xs[0] - 2 * s;
      if (c.canvas.width < w || c.canvas.height < h) { c.canvas.width = Math.max(w, c.canvas.width); c.canvas.height = Math.max(h, c.canvas.height); }
      c.clearRect(0, 0, w, h);
      c.font = faceOf(font, weight, size / s);
      c.fillStyle = "#fff";
      for (let i = line.from; i < line.to; i++) if (line.xs[i - line.from + 1] > line.xs[i - line.from] || text.codePointAt(i)! > 0xffff) c.fillText(String.fromCodePoint(text.codePointAt(i)!), (line.xs[i - line.from] - x0) / s, (top - line.y) / s);
      const d = c.getImageData(0, 0, w, h).data;
      for (let i = line.from; i < line.to; i++) {
        const a = Math.round((line.xs[i - line.from] - x0) / s), b = Math.round((line.xs[i - line.from + 1] - x0) / s), hit = hits.some(([p, r]) => i >= p && i < r);
        for (let y = 0; y < h; y++) for (let x = a; x < b; x++) {
          const t = d[(y * w + x) * 4 + 3] / 255, u = x0 + (x + 0.5) * s, v = top - (y + 0.5) * s;
          if (t < (large ? 0.25 : 0.4)) continue;
          const full = (hit ? 1 : tone) * (0.3 + 0.7 * Math.min(1, t * 1.3));
          cloud.add(u + (hit ? ASIDE : 0), v, hit ? LIFT : 0, large ? (s * 0.88) / Math.sqrt(full) : (s * 2) / full, full, KIND.still, part, hit ? RED : 0);
          /* its shadow on the plate, or the place it was taken from */
          if ((x + y) % 2 === 0 && (large || hit)) cloud.add(u + (hit ? 0 : 0.7), v - (hit ? 0 : 0.9), hit ? 0 : -6.6, s * (large ? 1.5 : 2.6), hit ? 0.24 : 0.16, KIND.still, part, hit ? RED : 0);
        }
      }
    }
  };
  const one = (text: string, size: number, weight: Weight, x: number, y: number, room = 999): Block => ({ text, size, weight, lines: wrap(text, size, weight, room, wide).slice(0, 1).map((l) => ({ ...l, xs: l.xs.map((v) => v + x), y })) });
  /** What holds a lifted word, and a mark for one that cannot be seen. */
  const hold = (block: Block, hits: Hit[], part: number) => {
    for (const [from, to] of hits) for (const line of block.lines) {
      const a = Math.max(from, line.from), b = Math.min(to, line.to);
      if (a >= b) continue;
      const unseen = line.xs[b - line.from] - line.xs[a - line.from] < 0.01, more = unseen ? 1.7 : 0.8, x0 = line.xs[a - line.from] - more, x1 = line.xs[b - line.from] + more, y0 = line.y - block.size * 0.3, y1 = line.y + block.size * 0.98;
      const box = (out: number, tone: number, step: number) => { for (const [p, r, u, v] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) rule((x, y, z, cell, t) => cloud.add(x + (z ? ASIDE : 0), y, z, cell / Math.sqrt(t), t, KIND.still, part, RED), p, r, u, v, out, step, 0.3, tone); };
      box(0, 0.42, 0.5);
      box(LIFT, 0.8, 0.42);
      for (const x of [x0, x1]) for (const y of [y0, y1]) cloud.line([x, y, 0], [x + ASIDE, y, LIFT], 0.5, 0.36, 0.5, KIND.still, part, RED);
      if (unseen) {
        for (let y = y0 + 0.8; y < y1 - 0.6; y += 0.4) for (let x = x0 + 0.8; x < x1 - 0.6; x += 0.4) cloud.add(x + ASIDE, y, LIFT, 0.36, 1, KIND.still, part, RED);
        /* which character it is */
        const code = `U+${block.text.codePointAt(a)!.toString(16).toUpperCase().padStart(4, "0")}`;
        if (block.size > 5) write(one(code, 3.6, 500, x1 + 1, y1 - 2.6), part, 1, [[0, code.length]], -1);
      }
      /* its light on the floor */
      for (let k = 0; k < (x1 - x0) * 9; k++) { const deep = rnd(k, x0) ** 1.6; cloud.add(mix(x0, x1, rnd(k, x1 + 7)), FLOOR - deep * 9, LIFT + deep * 14, 0.8, 0.5 * (1 - deep) ** 1.4, KIND.water, part, RED); }
    }
  };
  const across = (text: string, weight: Weight) => [...text].reduce((n, letter) => n + wide(letter, weight), 0);
  /** A text on one line, as much of it as there is room for. */
  const cut = (text: string, size: number, weight: Weight, x: number, y: number, room: number, from = 0): Block => {
    const all = text.slice(from), end = wrap(all, size, weight, room - size, wide)[0].to;
    return one((from ? "…" : "") + all.slice(0, end) + (end < all.length ? "…" : ""), size, weight, x, y);
  };

  const score = String(report.score);
  write(one(score, 17, 600, R - IN - across(score, 600) * 17, T - 19), -1, 0.96);
  /* the rule that took the points, under the lamps it took. Where they would touch, the next one hangs lower */
  const hung: [from: number, to: number][][] = [[], [], [], []];
  for (const { rule: id, from, to, critical } of taken) {
    const text = `${id} −${to - from}`, long = across(text, 500) * 3.9, x = Math.min(L + from * lamp, R - long), row = hung.findIndex((all) => all.every(([a, b]) => x > b + 1 || x + long < a - 1));
    if (row < 0) continue;
    const y = CALLS - row * CALL;
    hung[row].push([x, x + long]);
    rule(dot, L + (from + 0.1) * lamp, LAMPS - LAMP - 1.4, L + (from + 0.1) * lamp, y + 3.4, 0, 0.45, 0.3, 0.5);
    write(one(text, 3.9, 500, x, y), -1, critical ? 1 : 0.62);
  }

  const { name, description } = draft, plain = name.replace(/\s/g, " "), nameSize = Math.min(11.5, (PAGE.w - IN * 2 - 38) / Math.max(1, across(plain, 600)));
  const title = one(plain, nameSize, 600, L + IN, T - 17), nameHits = hitsIn(name);
  write(name.trim() ? title : one("no name", 11.5, 600, L + IN, T - 17), NAME, name.trim() ? 0.95 : 0.3, nameHits);
  if (!name.trim()) blocks.set(NAME, { ...title, lines: [{ from: 0, to: name.length, xs: Array.from({ length: name.length + 1 }, () => L + IN), y: T - 17 }] });
  rule(dot, L + IN, T - 24, R - IN, T - 24, 0, 0.5, 0.3, 0.4);

  const rows = params.slice(0, params.length > ROWS ? ROWS - 1 : ROWS), more = params.length - rows.length, foot = B + 6 + (rows.length + (more ? 1 : 0)) * ROW;
  rows.forEach((p, i) => {
    const y = foot - (i + 1) * ROW + 0.4, part = FIRST_PARAM + i, hits = hitsIn(p.text), start = hits.length && hits[0][0] > 24 ? hits[0][0] - 3 : 0;
    rule(dot, L + IN, y + ROW - 1.9, R - IN, y + ROW - 1.9, 0, 0.7, 0.26, 0.24);
    write(cut(p.name, 4.4, 500, L + IN, y, 34), part, 0.86);
    write(cut(p.declared ? `${p.type || "any type"}${p.required ? ", required" : ""}` : "not declared", 3.5, 400, L + IN + 37, y, 34), part, 0.5, [], -1);
    const text = cut(p.text || "no description", 3.5, 400, L + IN + 72, y, PAGE.w - IN * 2 - 72, start), marked = hits.map(([a, b]): Hit => [a - start + (start ? 1 : 0), b - start + (start ? 1 : 0)]);
    write(text, part, p.text ? 0.62 : 0.3, marked, -1);
    hold(text, marked, part);
  });
  if (more) write(one(`and ${more} more`, 3.5, 400, L + IN, B + 6.4), -1, 0.5);

  const top = T - 28, hits = hitsIn(description), body = fill(description, 500, L + IN, top, PAGE.w - IN * 2, top - foot - 3, wide, hits);
  if (description.trim()) write(body, TEXT, 0.9, hits);
  else { write(one("no description", 7.4, 500, L + IN, body.lines[0].y), TEXT, 0.3); blocks.set(TEXT, body); }
  lifted.set(NAME, nameHits).set(TEXT, hits);
  hold(title, nameHits, NAME);
  hold(body, hits, TEXT);

  const bad = rows.findIndex((p) => hitsIn(p.text).length), rest: Bench["rest"] = nameHits.length ? [NAME, nameHits[0][0]] : hits.length ? [TEXT, hits[0][0]] : bad >= 0 ? [FIRST_PARAM + bad, 0] : [TEXT, description.length];
  return {
    reader, blocks, rest, hits: lifted, tokens: report.tokens,
    scene: { key, cloud, w: PAGE.w + 26, h: PAGE.h + 72, target: [0, -21, 0], yaw: -0.34, pitch: 0.05, mode: 0, glow: 0.5, sway: 1.1, orbit: 0.5, blur: 0.35, moves: reader, like: "bench" }
  };
}

/** Where the reader goes for a letter of a part. The bar runs just under the line. */
export function under({ blocks }: Bench, part: number, index: number): [x: number, y: number] {
  const block = blocks.get(part) ?? blocks.get(TEXT)!, [x, y] = seatOf(block, index);
  return [clamp(x, L, R), y - mix(1.1, block.size * 0.26, 0.6)];
}

/** The letter that a line of sight goes to: one of the lifted words first, then what is on the page. */
export function letterAt({ blocks, hits }: Bench, [from, to]: [Vec3, Vec3]): [part: number, index: number] | null {
  for (const out of [LIFT, 0]) {
    const k = (out - from[2]) / to[2], u = from[0] + to[0] * k, v = from[1] + to[1] * k;
    if (Math.abs(u) > R + 3 || Math.abs(v) > T + 2) continue;
    const row = [...blocks].find(([part, b]) => part >= FIRST_PARAM && v > b.lines[0].y - 2 && v < b.lines[0].y + ROW - 2)?.[0], part = v > T - 24 ? NAME : row ?? TEXT, index = indexAt(blocks.get(part)!, u, v);
    if (out === 0 || hits.get(part)?.some(([a, b]) => index >= a && index <= b)) return [part, index];
  }
  return null;
}
