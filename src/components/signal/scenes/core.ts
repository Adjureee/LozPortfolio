import { AMBER, clamp, Cloud, KIND, MINE, pack, rnd, TEAM, type Colour, type Scene, type Vec3 } from "../engine/cloud";
import { Lifts } from "../engine/lifts";
import { binsOf, languageOf, monthsOf, type Commit, type FileLayer, type SourceFile } from "@/lib/evidence-rules";

/** Something in the picture that can be pointed at. */
export type Box = [min: Vec3, max: Vec3];
export type Spot = { id: number; at: Vec3; layer: number; file?: number; commit?: Commit; /** When the picture holds more than one repository. */ repo?: string; box?: Box };
export type Core = { scene: Scene; spots: Spot[]; boards: { layer: number; box: Box }[]; /** Where the name of each layer goes. */ names: { layer: number; at: Vec3 }[]; /** The start of each month on the dial. */ months: { text: string; at: Vec3 }[]; /** The boards as they are moved by hand. */ lifts?: Lifts; dial?: Dial; /** How far the files stand apart. */ pitch?: number };
/** The ring of commits: its radius and height, where its first step begins, and how wide and how many the steps are. */
export type Dial = { r: number; y: number; start: number; one: number; steps: number };
/** How much of the history has to be lit for the first `count` of `all` commits to show. The shader lights them one after another. */
export const playedTo = (count: number, all: number) => (count >= all ? 1 : (count - 0.5) / Math.max(1, all - 1) / 1.12);
/** What is part of layer `n` for the boxes that hide things. */
const ON = (n: number) => -300 - n;

/** Steel and lamp light: a language is a shade between cold and warm, never a toy colour. */
const TINTS: Record<string, Colour> = {
  PHP: [0.72, 0.79, 0.94], TypeScript: [0.66, 0.78, 0.96], Python: [0.76, 0.86, 0.9], Java: [0.86, 0.82, 0.78], Dart: [0.7, 0.83, 0.9],
  Blade: [1, 0.72, 0.46], HTML: [1, 0.72, 0.46], JavaScript: [1, 0.9, 0.7], CSS: [0.86, 0.8, 0.92], SQL: [1, 0.64, 0.36], Reports: [0.92, 0.8, 0.68], Forms: [0.84, 0.84, 0.8]
};
const PLAIN: Colour = [0.66, 0.71, 0.78];
export const tintOf = (language: string): Colour => TINTS[language] ?? PLAIN;

const STEP = 9;
const DIAL = -8;

/**
 * An opened project. Each layer is one of its folders, each block one of its files, as tall as the file is large.
 * The dial around it holds the commits in date order, one brick each: the owner's bright, the team's dim.
 */
export function core(key: string, files: SourceFile[], layers: FileLayer[], commits: Commit[], q: number): Core {
  const cloud = new Cloud(), spots: Spot[] = [], names: Core["names"] = [], boards: Core["boards"] = [];
  const most = Math.max(1, ...layers.map((l) => l.files.length)), across = Math.ceil(Math.sqrt(most * 1.5));
  const pitch = clamp(62 / across, 3.1, 7.2), w = pitch * 0.68, step = 0.37 * q * clamp(pitch / 5.2, 0.8, 1.3), cell = step * 0.78;
  const tall = (bytes: number) => clamp(Math.log2(Math.max(bytes, 1) / 90) * 0.56, 0.7, 6.2);
  const sizes = layers.map((l) => { const c = Math.max(4, Math.ceil(Math.sqrt(l.files.length * 1.5))), r = Math.max(3, Math.ceil(l.files.length / c)); return { c, x: (c * pitch) / 2 + 2.2, z: (r * pitch) / 2 + 2.2 }; });
  const radius = Math.max(26, ...sizes.map((s) => Math.hypot(s.x, s.z))) + 6;

  layers.forEach((layer, L) => {
    const kind = KIND.layer + L, y = L * STEP, { c, x: X, z: Z } = sizes[L];
    board(cloud, kind, y, X, Z, q, L);
    names.push({ layer: L, at: [X + 1.5, y, Z] });
    boards.push({ layer: L, box: [[-X, y - 1.3, -Z], [X, y, Z]] });
    const used = Math.min(c, layer.files.length), rows = Math.ceil(layer.files.length / c);
    for (let i = layer.files.length; i < rows * c && rows > 1; i++) socket(cloud, kind, [((i % c) - (used - 1) / 2) * pitch, y + 0.04, (rows - 1) / 2 * pitch], w, step, cell);
    layer.files.forEach((file, i) => {
      const [path, bytes] = files[file], col = i % c, row = Math.floor(i / c), h = tall(bytes);
      const x = (col - (used - 1) / 2) * pitch, z = (row - (rows - 1) / 2) * pitch;
      block(cloud, kind, file, [x, y, z], w, h, step, cell, pack(tintOf(languageOf(path))));
      const box: Box = [[x - w / 2 + 0.06, y, z - w / 2 + 0.06], [x + w / 2 - 0.06, y + h - 0.06, z + w / 2 - 0.06]];
      cloud.solid(...box, ON(L));
      spots.push({ id: file, at: [x, y + h * 0.6, z], layer: L, file, box });
      /* each file is wired to the lane in front of it. Files of one folder share an unbroken lane; a new folder starts at a ring */
      const lane = z + pitch / 2, folder = path.slice(0, path.lastIndexOf("/") + 1), same = (j: number) => j >= 0 && j < layer.files.length && Math.floor(j / c) === row && files[layer.files[j]][0].slice(0, folder.length) === folder && !files[layer.files[j]][0].slice(folder.length).includes("/");
      for (const off of [-0.16, 0.16]) cloud.line([x + off * w, y + 0.05, z + w / 2 + step], [x + off * w, y + 0.05, lane], step, cell * 0.72, 0.42, kind, file);
      cloud.line([same(i - 1) ? x - pitch / 2 : x - w * 0.4, y + 0.05, lane], [same(i + 1) ? x + pitch / 2 : x + w * 0.4, y + 0.05, lane], step * 0.8, cell * 0.78, 0.62, kind, file);
      if (!same(i - 1)) for (let a = 0; a < 8; a++) cloud.add(x - w * 0.4 - 0.36 + Math.cos(a * 0.785) * 0.34, y + 0.05, lane + Math.sin(a * 0.785) * 0.34, cell * 0.72, 0.8, kind, file, AMBER);
      /* the pad it stands on */
      const p = w / 2 + step * 1.1;
      for (const [ax, az, bx, bz] of [[-p, -p, p, -p], [p, -p, p, p], [p, p, -p, p], [-p, p, -p, -p]]) cloud.line([x + ax, y + 0.04, z + az], [x + bx, y + 0.04, z + bz], step * 1.5, cell * 0.62, 0.3, kind, file);
    });
  });

  /* cables from the ground to the top layer, just outside the corners of the smallest board */
  const top = (layers.length - 1) * STEP, inner = sizes.at(-1) ?? { x: 12, z: 9 };
  for (let i = 0; i < 24 && top > 0; i++) {
    const corner = i % 4, k = Math.floor(i / 4) - 2.5, sx = corner % 2 ? 1 : -1, sz = corner < 2 ? 1 : -1;
    cloud.line([sx * (inner.x - 1.1), 0, sz * (inner.z - 2.2) + k * 0.5], [sx * (inner.x - 1.1), top, sz * (inner.z - 2.2) + k * 0.5], 0.5 * q, 0.34 * q, 0.85, KIND.cable, -10 - i, i % 3 ? 0 : AMBER);
  }

  const lifts = new Lifts(sizes.map(({ x, z }, L) => ({ x, z, y: L * STEP })));
  const [months, ring] = dial(cloud, spots, commits, radius, q);
  for (let i = 0; i < 1100 / q; i++) cloud.add((rnd(i) - 0.5) * 230, -8 + rnd(i, 2) * 110, (rnd(i, 3) - 0.5) * 200, 0.3 + rnd(i, 6) * 0.2, 0.08 + rnd(i, 4) ** 3 * 0.4, KIND.dust);

  const height = top + 7;
  return {
    spots, names, boards, months, lifts, dial: ring, pitch,
    scene: { moves: lifts, key, cloud, w: radius * 2 + 9, h: height * 0.94 + radius * 0.98 + 14, taller: Math.max(0, layers.length - 1) * 0.86, target: [0, height / 2 - 12, 0], yaw: 0.52, pitch: 0.42, mode: 1, glow: 0.62, sway: 0, orbit: true, blur: 0.3, fog: 0.004 }
  };
}

/** One layer: a circuit board with a lit edge, pins at the front and a stud in each corner. */
function board(cloud: Cloud, kind: number, y: number, X: number, Z: number, q: number, layer: number) {
  const at = (x: number, yy: number, z: number, cell: number, tone: number, hue = 0) => cloud.add(x, yy, z, cell, tone, kind, -1, hue);
  for (let x = -X + 1; x < X - 0.5; x += 1.15 * q) for (let z = -Z + 1; z < Z - 0.5; z += 1.15 * q) at(x, y, z, 0.3 * q, 0.17 + 0.07 * rnd(x * 3 + z, layer));
  const ring = (dy: number, cell: number, tone: number, step: number, hue = 0) => {
    const c: Vec3[] = [[-X, y + dy, -Z], [X, y + dy, -Z], [X, y + dy, Z], [-X, y + dy, Z]];
    c.forEach((p, i) => cloud.line(p, c[(i + 1) % 4], step, cell, tone, kind, -1, hue));
  };
  ring(0, 0.42 * q, 0.86, 0.46 * q);
  ring(-0.62, 0.36 * q, 0.7, 0.92 * q, AMBER);
  ring(-1.3, 0.36 * q, 0.42, 0.5 * q);
  for (let x = -X + 3; x < X - 3; x += 0.62 * q) if (Math.floor((x + X) / 5.4) % 2) for (let d = 0; d < 1.5; d += 0.42 * q) at(x, y + 0.02, Z - 0.5 - d, 0.3 * q, 0.66);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; at(sx * (X - 1.3) + Math.sin(t) * 0.62, y + 0.05, sz * (Z - 1.3) + Math.cos(t) * 0.62, 0.3 * q, 0.7); }
  cloud.solid([-X, y - 1.3, -Z], [X, y - 0.05, Z], ON(layer));
}

/** A place with no file in it: only the outline of the pad. */
function socket(cloud: Cloud, kind: number, [x, y, z]: Vec3, w: number, step: number, cell: number) {
  const r = w / 2, k = w * 0.28;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cloud.line([x + sx * r, y, z + sz * r], [x + sx * (r - k), y, z + sz * r], step, cell * 0.7, 0.3, kind);
    cloud.line([x + sx * r, y, z + sz * r], [x + sx * r, y, z + sz * (r - k)], step, cell * 0.7, 0.3, kind);
  }
}

/** One file. Its sides carry rows like lines of text, in the colour of its language. */
function block(cloud: Cloud, kind: number, id: number, [cx, y, cz]: Vec3, w: number, h: number, step: number, cell: number, hue: number) {
  const r = w / 2, n = Math.max(3, Math.round(w / step));
  const at = (x: number, yy: number, z: number, tone: number, tint = 0, big = 1) => cloud.add(cx + x, y + yy, cz + z, cell * big, tone, kind, id, tint);
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) {
    /* the lid: a frame, a slot and a small mark, like a cartridge */
    const u = i / n, v = j / n, slot = v > 0.62 && v < 0.78 && u > 0.18 && u < 0.82, mark = v < 0.34 && u > 0.66 && u < 0.84;
    at(-r + w * u, h, -r + w * v, slot ? 0.14 : mark ? 0.95 : 0.4, hue, mark ? 1.1 : 0.95);
  }
  for (let i = 0; i <= n; i++) {
    const k = -r + (w * i) / n;
    for (const s of [-1, 1]) { at(k, h, s * r, 0.95, hue); at(s * r, h, k, 0.95, hue); at(k, 0, s * r, 0.42); at(s * r, 0, k, 0.42); }
  }
  const up = Math.max(1, Math.round(h / step));
  for (let j = 1; j < up; j++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(sx * r, (h * j) / up, sz * r, 0.7);
  const rows = Math.floor((h - 0.5) / (step * 1.35));
  for (let j = 0; j < rows; j++) for (let side = 0; side < 4; side++) {
    const seed = id * 13 + j * 7 + side, indent = Math.floor(rnd(seed) * 3), long = indent + 2 + Math.floor(rnd(seed, 2) * (n - 2)), light = [0.6, 0.44, 0.34, 0.5][side];
    for (let i = 1 + indent; i < Math.min(n, long); i++) {
      const k = -r + (w * i) / n, yy = 0.55 + j * step * 1.35, first = i < 2 + indent + (n > 6 ? 1 : 0);
      if (side === 0) at(k, yy, r, light + (first ? 0.2 : 0), first ? hue : 0); else if (side === 1) at(r, yy, -k, light + (first ? 0.16 : 0), first ? hue : 0);
      else if (side === 2) at(-k, yy, -r, light, first ? hue : 0); else at(-r, yy, k, light + (first ? 0.16 : 0), first ? hue : 0);
    }
  }
}

/** The commits around the project, clockwise from the first day to the last. */
function dial(cloud: Cloud, spots: Spot[], commits: Commit[], R: number, q: number): [Core["months"], Dial] {
  const round = (r: number, y: number, step: number, cell: number, tone: number, kind = 0, hue = 0) => {
    const n = Math.round((r * Math.PI * 2) / step);
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; cloud.add(Math.sin(t) * r, y, Math.cos(t) * r, cell, tone, kind, -1, hue); }
  };
  round(R - 1.6, DIAL, 0.5 * q, 0.42 * q, 0.62);
  round(R + 2.6, DIAL, 0.5 * q, 0.42 * q, 0.7);
  round(R + 2.6, DIAL - 1.3, 0.8 * q, 0.36 * q, 0.6, 0, AMBER);
  round(R + 2.6, DIAL - 2.4, 0.5 * q, 0.4 * q, 0.34);
  for (let r = R + 9, i = 0; r < 150; r += 7 + i++ * 1.6) round(r, DIAL - 3, (1.5 + i * 0.4) * q, 0.62, 0.36 * (1 - r / 160), KIND.twinkle);
  for (let t = 0; t < 48; t++) for (let r = R + 6; r < 128; r += 3.4 * q) cloud.add(Math.sin(t * 0.1309) * r, DIAL - 3, Math.cos(t * 0.1309) * r, 0.5, 0.26 * (1 - r / 140));

  const months: Core["months"] = [], { bins, days } = binsOf(commits), from = -2.7, span = 5.4, one = Math.min(span / Math.max(bins.length, 1), 0.12), start = bins.length * one < span ? (-bins.length * one) / 2 : from;
  const highest = Math.max(1, ...bins.map((b) => b.length)), brick = Math.min(1.1, 24 / highest), wide = Math.min(one * R * 0.74, 2.6);
  let order = 0;
  bins.forEach((bin, b) => {
    const t = start + (b + 0.5) * one, month = monthsOf(commits[0][1] + b * days, commits[0][1] + b * days);
    if (month !== months.at(-1)?.text) months.push({ text: month, at: [Math.sin(t) * (R + 9), DIAL - 2, Math.cos(t) * (R + 9)] });
    for (let d = 0; d < (b % 7 ? 1.1 : 2.2); d += 0.4 * q) cloud.add(Math.sin(t) * (R + 3.2 + d), DIAL, Math.cos(t) * (R + 3.2 + d), 0.32 * q, b % 7 ? 0.5 : 0.85);
    /* the owner's commits at the foot of each day, the team's on top of them */
    [...bin].sort((x, y) => y[2] - x[2]).forEach((commit, k) => {
      const id = (commit[2] ? MINE : TEAM) + order, y = DIAL + 0.3 + k * brick, turn = Math.floor((order / Math.max(commits.length - 1, 1)) * 999) * 10;
      const tone = commit[2] ? 0.9 : 0.4, step = 0.4 * q, nx = Math.max(1, Math.round(wide / step)), ny = Math.max(1, Math.round((brick * 0.6) / step));
      for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) for (const r of [R + 1.3, R - 0.3]) {
        const a = t + ((i / nx - 0.5) * wide) / R;
        cloud.add(Math.sin(a) * r, y + (j + 0.5) * ((brick * 0.6) / ny), Math.cos(a) * r, turn + Math.min(0.32 * q, brick * 0.62), tone * (r > R ? 1 : 0.7), KIND.brick, id);
      }
      /* its reflection in the floor */
      if (k < 9) for (let i = 0; i <= nx; i++) { const a = t + ((i / nx - 0.5) * wide) / R; cloud.add(Math.sin(a) * (R + 1.3), DIAL * 2 - 5.6 - y, Math.cos(a) * (R + 1.3), turn + Math.min(0.32 * q, brick * 0.62), tone * 0.32 * (1 - k / 9), KIND.brick, id); }
      spots.push({ id, at: [Math.sin(t) * (R + 0.5), y + brick / 2, Math.cos(t) * (R + 0.5)], layer: 0, commit });
      order++;
    });
  });
  return [months.length > 8 ? months.filter((_, i) => i % Math.ceil(months.length / 8) === 0) : months, { r: R, y: DIAL, start, one, steps: bins.length }];
}
