import { calendarOf, type Dated, type RepoHistory } from "@/lib/evidence-rules";
import { AMBER, Cloud, KIND, MINE, rnd, TEAM } from "../engine/cloud";
import type { Core, Spot } from "./core";

export type Field = Core & {
  /** What stands in the light after this much of the history has been played: how many commits, how many of them the owner's, and the month. */
  told: (played: number) => { month: string; all: number; mine: number };
  commits: Dated[];
};

const CELL = 2.7, WEEKS = 6, WIDE = CELL * 7 + 3.6, DEEP = CELL * WEEKS + 6.6;
/** The shader lights a commit when the play has passed its turn. This is the same sum, so the counter always matches the lights. */
const LEAD = 1.12;

/** Every commit on the calendar: a page for each month that has any, a light on its own date, one on top of the other. */
export function history(key: string, histories: RepoHistory[], columns: number, q: number): Field {
  const cloud = new Cloud(), { commits, places, pages } = calendarOf(histories), spots: Spot[] = [], months: Core["months"] = [];
  const last = Math.max(commits.length - 1, 1), rows = Math.ceil(pages.length / columns), highest = Math.max(1, ...places.map((p) => p.below + 1)), brick = Math.min(1.15, 34 / highest);
  const turnOf = (i: number) => Math.floor((i / last) * 999);
  const corner = (page: number): [number, number] => {
    const row = Math.floor(page / columns), inRow = Math.min(columns, pages.length - row * columns);
    return [((page % columns) - (inRow - 1) / 2) * WIDE - (CELL * 7) / 2, (row - (rows - 1) / 2) * DEEP - (CELL * WEEKS) / 2];
  };

  pages.forEach((p, i) => {
    const [x0, z0] = corner(i), turn = turnOf(p.from) * 10, w = CELL * 7, at = (x: number, z: number, cell: number, tone: number, hue = 0) => cloud.add(x0 + x, 0, z0 + z, turn + cell, tone, KIND.brick, -1, hue);
    /* the page: a corner for each day, a brighter rule along the top, notches for the weeks */
    for (let d = 0; d < p.days; d++) {
      const c = (p.lead + d) % 7, r = Math.floor((p.lead + d) / 7);
      for (const [a, b] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) at((c + a) * CELL, (r + b) * CELL, 0.36, 0.56);
      for (let k = 0.3; k < 0.8; k += 0.2 * q) for (const e of [0.12, 0.88]) { at((c + k) * CELL, (r + e) * CELL, 0.32, 0.25); at((c + e) * CELL, (r + k) * CELL, 0.32, 0.25); }
    }
    for (let x = 0; x <= w; x += 0.36 * q) at(x, -1.1, 0.36, 0.8);
    for (let x = 0; x <= w; x += 0.7 * q) at(x, -1.7, 0.36, 0.7, AMBER);
    months.push({ text: p.month, at: [x0 + w / 2, 0, z0 + CELL * WEEKS + 1.4] });
  });

  commits.forEach(({ commit, repo }, i) => {
    const p = places[i], [x0, z0] = corner(p.page), x = x0 + (p.column + 0.5) * CELL, z = z0 + (p.row + 0.5) * CELL, y = p.below * brick, id = (commit[2] ? MINE : TEAM) + i, turn = turnOf(i) * 10;
    const tone = commit[2] ? 0.92 : 0.42, r = CELL * 0.33, n = Math.round((r * 2) / (0.36 * q)), up = Math.max(2, Math.round((brick * 0.72) / (0.32 * q))), cell = Math.min(0.42 * q, brick * 0.5), topmost = !places.some((o, k) => k > i && o.below === p.below + 1 && o.page === p.page && o.column === p.column && o.row === p.row);
    const add = (dx: number, dy: number, dz: number, k: number) => {
      cloud.add(x + dx, y + dy, z + dz, turn + cell, tone * k, KIND.brick, id, commit[2] ? 0.12 : 0);
      /* the pages are glass: the lowest lights show in them */
      if (y + dy < 9 && rnd(cloud.count) < 0.6) cloud.add(x + dx, -0.8 - (y + dy) * 0.9, z + dz, turn + cell, tone * k * 0.3 * (1 - (y + dy) / 10), KIND.brick, id);
    };
    for (let a = 0; a <= n; a++) for (let j = 0; j <= up; j++) {
      const u = -r + (r * 2 * a) / n, v = 0.12 + (brick * 0.72 * j) / up;
      add(u, v, r, 1); add(r, v, u, 0.66); add(-r, v, u, 0.66); add(u, v, -r, 0.5);
    }
    cloud.solid([x - r + 0.05, y, z - r + 0.05], [x + r - 0.05, y + brick * 0.76, z + r - 0.05], 0, turn / 9990);
    if (topmost) for (let a = 1; a < n; a++) for (let b = 1; b < n; b++) add(-r + (r * 2 * a) / n, brick * 0.72 + 0.12, -r + (r * 2 * b) / n, 0.86);
    spots.push({ id, at: [x, y + brick / 2, z], layer: 0, commit, repo, box: [[x - r, y, z - r], [x + r, y + brick * 0.8, z + r]] });
  });

  /* everything that stands here, as the camera sees it, so any number of months and any height fits */
  const yaw = -0.42, pitch = 0.62, W = Math.min(columns, pages.length) * WIDE, D = rows * DEEP, seen = [Infinity, -Infinity, Infinity, -Infinity];
  const see = (x: number, y: number, z: number) => {
    const across = x * Math.cos(yaw) + z * Math.sin(yaw), up = y * Math.cos(pitch) - (z * Math.cos(yaw) - x * Math.sin(yaw)) * Math.sin(pitch);
    seen[0] = Math.min(seen[0], across); seen[1] = Math.max(seen[1], across); seen[2] = Math.min(seen[2], up); seen[3] = Math.max(seen[3], up);
  };
  pages.forEach((_, i) => { const [x, z] = corner(i); for (const a of [0, CELL * 7]) for (const b of [-1.7, CELL * WEEKS]) see(x + a, 0, z + b); });
  spots.forEach(({ at: [x, y, z] }) => see(x, y + brick, z));
  const middle = (seen[0] + seen[1]) / 2;
  for (let i = 0; i < 1500 / q; i++) cloud.add((rnd(i) - 0.5) * W * 2.4, rnd(i, 2) ** 2 * 70, (rnd(i, 3) - 0.5) * D * 2, 0.3 + rnd(i, 6) * 0.2, 0.08 + rnd(i, 4) ** 3 * 0.4, KIND.dust);
  return {
    spots, months, boards: [], names: [], commits,
    told: (played) => {
      const dark = commits.findIndex((_, i) => turnOf(i) / 999 > played * LEAD), all = dark < 0 ? commits.length : dark;
      return { month: pages[places[Math.max(0, all - 1)]?.page]?.month ?? "", all, mine: commits.slice(0, all).filter((c) => c.commit[2]).length };
    },
    scene: { key, cloud, w: (seen[1] - seen[0]) * 1.12, h: (seen[3] - seen[2]) * 1.16, target: [middle * Math.cos(yaw), (seen[2] + seen[3]) / 2 / Math.cos(pitch), middle * Math.sin(yaw)], yaw, pitch, mode: 0, glow: 0.62, sway: 0, orbit: true, blur: 0.3, fog: 0.003 }
  };
}
