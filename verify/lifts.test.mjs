// node --test verify/lifts.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

/* the page is built without file endings in its imports, and with @ for src */
const base = process.env.SIGNAL ?? "../src/components/signal/", code = (file) => new URL(base + file, import.meta.url), src = new URL("../src/", import.meta.url).href;
registerHooks({ resolve: (what, from, next) => { const to = what.startsWith("@/") ? src + what.slice(2) : what; try { return next(to, from); } catch (error) { if (to === what && !what.startsWith(".")) throw error; return next(`${to}.ts`, from); } } });
const { Lifts, TRAYS } = await import(code("engine/lifts.ts"));
const { core, playedTo } = await import(code("scenes/core.ts"));
const { binsOf, layersOf, talliesOf, tallyLine } = await import("../src/lib/evidence-rules.ts");
const { UNITS, RINGS } = await import(code("engine/rack.ts"));

const saved = JSON.parse(readFileSync(new URL("../src/data/evidence.json", import.meta.url), "utf8"));
const projects = saved.files.map((f) => { const layers = layersOf(f.files); return { repo: f.repo, files: f.files, layers, commits: saved.histories.find((h) => h.repo === f.repo)?.commits ?? [] }; });

/** A camera on a window, as the stage has it. */
const LENS = 1 / Math.tan(0.3);
const eyeOf = ({ scene }, [width, height, free], yaw, open = 0) => {
  const tall = scene.h + open * scene.taller, dist = LENS * Math.max(tall / 2 / (free.h / height), scene.w / 2 / ((width / height) * (free.w / width)));
  return { cam: { t: [0, scene.target[1] + (open * scene.taller) / 2, 0], dist, yaw, pitch: scene.pitch, f: LENS, aspect: width / height }, free, width, height, pointer: { x: 0, y: 0, over: false }, look: { open } };
};
const WINDOWS = { desktop: [1440, 900, { x: 500, y: 64, w: 912, h: 790 }], phone: [390, 844, { x: 0, y: 60, w: 390, h: 410 }], wide: [844, 390, { x: 330, y: 50, w: 490, h: 330 }] };
/** Where a point is in the free part of the window, from -1 to 1 each way, and how far away. */
const seen = (eye, p) => {
  const { t, dist, yaw, pitch, f, aspect } = eye.cam, [x, y, z] = p.map((v, k) => v - t[k]), a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), X = x * a + z * b, Z = z * a - x * b, w = dist - (y * d + Z * c);
  return [(X * f) / aspect / w / (eye.free.w / eye.width), ((y * c - Z * d) * f) / w / (eye.free.h / eye.height), w];
};
const settle = (lifts, eye, seconds = 2) => { for (let t = 0; t < seconds; t += 1 / 60) { lifts.step(1 / 60, false); lifts.write(new Float32Array(RINGS), new Float32Array(UNITS * 2), eye); } };
const close = (a, b, e = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < e);

for (const { repo, files, layers, commits } of projects) test(`every folder of ${repo} can be lifted out, stands in full view, and is straight and in order`, () => {
  const made = core(repo, files, layers, commits, 2.4), { lifts, boards, spots } = made;
  assert.ok(layers.length <= TRAYS, "there is room for every folder");
  for (const window of Object.values(WINDOWS)) for (const yaw of [0.52, -2.9, 3.4, 9]) {
    const eye = eyeOf(made, window, yaw);
    layers.forEach((layer, L) => {
      lifts.lift(L);
      settle(lifts, eye);
      const [[x0, , z0], [x1, y, z1]] = boards[L].box, corners = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map((p) => seen(eye, lifts.place(L, p)));
      for (const [px, py] of corners) assert.ok(Math.abs(px) <= 0.96 && Math.abs(py) <= 0.96, `${layer.name}: a corner lies at ${px.toFixed(2)}, ${py.toFixed(2)}`);
      const own = spots.filter((s) => s.box && s.layer === L), at = own.map((s) => seen(eye, lifts.place(L, [(s.box[0][0] + s.box[1][0]) / 2, y, (s.box[0][2] + s.box[1][2]) / 2])));
      own.forEach((s) => { const [px, py] = seen(eye, lifts.place(L, [s.at[0], s.box[1][1], s.box[0][2]])); assert.ok(Math.abs(px) <= 1 && Math.abs(py) <= 1, `${files[s.file][0]} sticks out`); });
      /* read like a page: the first at the top left, the next one to its right, the next row below */
      at.forEach(([px, py], i) => { if (i) assert.ok(px > at[i - 1][0] + 0.01 ? Math.abs(py - at[i - 1][1]) < 0.02 : py < at[i - 1][1] - 0.02, `${layer.name}: file ${i + 1} follows file ${i}`); });
      /* and nothing of the others comes in front of it */
      const near = Math.max(...corners.map((c) => c[2]));
      boards.forEach((b) => { if (b.layer !== L) for (const p of [b.box[0], b.box[1]]) assert.ok(seen(eye, lifts.place(b.layer, p))[2] > near - 1, `${layers[b.layer].name} is behind ${layer.name}`); });
    });
    lifts.lift(null);
    settle(lifts, eye);
  }
});

const E = projects.find((p) => p.repo.includes("e-request")), whole = () => core("e", E.files, E.layers, E.commits, 2.4);

test("a board that hangs in its place is exactly where it was drawn, also when the project is pulled apart", () => {
  const made = whole(), { lifts } = made;
  for (const open of [0, 3.1]) {
    const eye = eyeOf(made, WINDOWS.desktop, 0.52, open);
    settle(lifts, eye, 0.1);
    E.layers.forEach((_, L) => assert.ok(close(lifts.place(L, [3, L * 9 + 1, -4]), [3, L * 9 + 1 + L * open, -4])));
    lifts.lift(2);
    settle(lifts, eye);
    assert.ok(!close(lifts.place(2, [0, 18, 0]), [0, 18 + 2 * open, 0], 5), "it left");
    lifts.lift(null);
    settle(lifts, eye);
    E.layers.forEach((_, L) => assert.ok(close(lifts.place(L, [3, L * 9 + 1, -4]), [3, L * 9 + 1 + L * open, -4]), "and it is back"));
    assert.equal(lifts.others, 1);
    assert.equal(lifts.front, 0);
  }
});

test("on its way a board never jumps, turns inside out or changes its size", () => {
  const made = whole(), { lifts } = made, eye = eyeOf(made, WINDOWS.desktop, 2.6);
  settle(lifts, eye, 0.1);
  const marks = [[-9, 27, -7], [9, 27, -7], [-9, 27, 7], [0, 33, 0]], where = () => marks.map((p) => lifts.place(3, p)), gap = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  let old = where(), most = 0;
  const size = old.flatMap((a, i) => old.slice(i + 1).map((b) => gap(a, b)));
  const side = (a, b) => a.map((v, k) => v - b[k]), hand = ([o, a, b, c]) => { const [u, v, w] = [side(a, o), side(b, o), side(c, o)]; return Math.sign(u[0] * (v[1] * w[2] - v[2] * w[1]) + u[1] * (v[2] * w[0] - v[0] * w[2]) + u[2] * (v[0] * w[1] - v[1] * w[0])); }, way = hand(old);
  for (const to of [3, null, 3, 1]) {
    lifts.lift(to);
    for (let i = 0; i < 40; i++) {
      settle(lifts, eye, 1 / 60 - 1e-6);
      const now = where();
      now.forEach((p, k) => { most = Math.max(most, gap(p, old[k])); });
      now.flatMap((a, i) => now.slice(i + 1).map((b) => gap(a, b))).forEach((v, i) => assert.ok(Math.abs(v - size[i]) < 1e-6, "it stays rigid"));
      assert.equal(hand(now), way, "it is not mirrored");
      old = now;
    }
  }
  assert.ok(most < 9, `the longest step in one frame is ${most.toFixed(1)}`);
});

test("only one folder is out, everything else is dim meanwhile, and with reduced motion it is there at once", () => {
  const made = whole(), { lifts } = made, eye = eyeOf(made, WINDOWS.desktop, 0.52), spin = new Float32Array(RINGS), units = new Float32Array(UNITS * 2);
  lifts.lift(1);
  settle(lifts, eye);
  lifts.lift(4);
  settle(lifts, eye);
  assert.deepEqual(lifts.up.map((v) => v > 0.5), E.layers.map((_, i) => i === 4));
  lifts.write(spin, units, eye);
  assert.ok(lifts.others > 0.25, "what is dim can still be made out");
  assert.ok(spin[4] > 0.99 && lifts.others < 0.5 && E.layers.every((_, i) => i === 4 || spin[i] < 0.5));
  assert.ok(lifts.front > 10, "the lens is focused on it");
  /* what the graphics card is told is the same as what the page counts with */
  const told = (n, [x, y, z]) => [0, 1, 2].map((r) => units[n * 12 + r * 4] * x + units[n * 12 + r * 4 + 1] * y + units[n * 12 + r * 4 + 2] * z + units[n * 12 + r * 4 + 3]);
  E.layers.forEach((_, L) => assert.ok(close(told(L, [4, L * 9 + 2, 5]), lifts.place(L, [4, L * 9 + 2, 5]), 1e-3)));
  lifts.lift(0);
  lifts.step(1 / 60, true);
  assert.deepEqual(lifts.up, E.layers.map((_, i) => (i === 0 ? 1 : 0)));
  /* and then it does not follow the pointer either */
  const at = (over) => { for (let i = 0; i < 9; i++) { lifts.write(spin, units, { ...eye, pointer: { x: 0.4, y: 0.9, over } }); lifts.step(1 / 60, true); } lifts.write(spin, units, eye); return lifts.place(0, [5, 6, 5]); };
  assert.ok(close(at(true), at(false)));
});

test("a board only ever comes closer on its way out, so it never sinks into the ones behind it", () => {
  const made = whole(), { lifts, boards } = made, eye = eyeOf(made, WINDOWS.desktop, 0.52);
  E.layers.forEach((layer, L) => {
    lifts.lift(null);
    settle(lifts, eye);
    lifts.lift(L);
    const [a, b] = boards[L].box, middle = a.map((v, k) => (v + b[k]) / 2);
    let old = seen(eye, middle)[2];
    for (let i = 0; i < 70; i++) { settle(lifts, eye, 1 / 60 - 1e-6); const far = seen(eye, lifts.place(L, middle))[2]; assert.ok(far <= old + 1e-6, `${layer.name} goes away again in frame ${i}`); old = far; }
  });
});

test("the board in front leans to the pointer a little, the same to both sides, and stays in full view", () => {
  const made = whole(), { lifts, boards } = made;
  for (const window of Object.values(WINDOWS)) {
    const [width, height, free] = window, [[x0, , z0], [x1, y, z1]] = boards[1].box;
    /** Its corners once it has come to rest with the pointer at a place in the free part of the window. */
    const at = (px, py, over = true) => {
      const eye = eyeOf(made, window, 0.52);
      eye.pointer = { x: (free.x + free.w * px) / width, y: (free.y + free.h * py) / height, over };
      lifts.lift(1);
      settle(lifts, eye, 3);
      return [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map((p) => seen(eye, lifts.place(1, p)));
    };
    const rest = at(0.9, 0.2, false), middle = at(0.5, 0.5), left = at(0, 0.5), right = at(1, 0.5), up = at(0.5, 0), down = at(0.5, 1);
    assert.ok(middle.every((c, i) => close(c, rest[i], 1e-4)), "a pointer in the middle changes nothing");
    for (const c of [left, right, up, down].flat()) assert.ok(Math.abs(c[0]) <= 1 && Math.abs(c[1]) <= 1, "it stays in view");
    /* how much farther away its right side is than its left, and its far side than its near one */
    const side = (c) => c[1][2] - c[0][2], tip = (c) => c[0][2] - c[3][2];
    assert.ok(side(left) * side(right) < 0 && Math.abs(side(left) + side(right)) < 0.02 * Math.abs(side(left)), "as far to the left as to the right");
    assert.ok((tip(up) - tip(rest)) * (tip(down) - tip(rest)) < 0, "and up as well as down");
    assert.ok(side(right) > 0.5 && tip(up) > tip(rest), "the side that is pointed at gives way, like something that is held");
    assert.ok(at(-3, 0.5).every((c, i) => close(c, left[i], 1e-4)), "and no farther when the pointer leaves the picture");
  }
});

test("a board comes out the short way, however often the project was turned round", () => {
  const way = (yaw) => {
    const made = whole(), eye = eyeOf(made, WINDOWS.desktop, yaw), path = [];
    made.lifts.lift(2);
    for (let t = 0; t < 1; t += 1 / 60) { settle(made.lifts, eye, 1 / 120); path.push(...seen(eye, made.lifts.place(2, made.boards[2].box[0]))); }
    return path;
  };
  for (const turns of [-3, 1, 2]) assert.ok(close(way(0.52 + turns * Math.PI * 2), way(0.52), 1e-6), `after ${turns} turns`);
});

test("before anything was lifted every board is where it was drawn", () => {
  const { lifts, boards } = whole();
  boards.forEach((b) => assert.deepEqual(lifts.place(b.layer, b.box[1]), [...b.box[1]]));
});

test("what is pointed at is what is seen: a line of sight finds the same place on a board, wherever it is", () => {
  const made = whole(), { lifts } = made, eye = eyeOf(made, WINDOWS.desktop, 1.1), p = [5, 20, -3], from = [40, 60, 90];
  for (const to of [null, 2]) {
    lifts.lift(to);
    settle(lifts, eye);
    const now = lifts.place(2, p), way = now.map((v, k) => v - from[k]), [f, d] = lifts.local(2, [from, way]);
    assert.ok(close(f.map((v, k) => v + d[k]), p));
  }
});

test("by each date as many commits are counted as the list holds up to that day, and mine among them", () => {
  for (const { repo, commits } of [...projects, { repo: "long", commits: Array.from({ length: 700 }, (_, i) => [`${i}`, 19000 + Math.floor(i * 1.7), i % 3 ? 0 : 1]) }]) {
    const tallies = talliesOf(commits);
    tallies.forEach(({ day, total, mine }, i) => {
      assert.equal(total, commits.filter((c) => c[1] <= day).length, `${repo}: by day ${day}`);
      assert.equal(mine, commits.filter((c) => c[1] <= day && c[2]).length);
      assert.ok(!i || day > tallies[i - 1].day);
    });
    if (commits.length) { assert.deepEqual(tallies.at(-1), { day: commits.at(-1)[1], total: commits.length, mine: commits.filter((c) => c[2]).length }); assert.equal(tallies.length, binsOf(commits).bins.length); }
  }
  assert.deepEqual(talliesOf([]), []);
  assert.equal(tallyLine({ day: 1, total: 1, mine: 1 }, false), "1 commit");
  assert.equal(tallyLine({ day: 1, total: 12, mine: 5 }, true), "12 commits, 5 mine");
});

test("and just those are lit on the ring", () => {
  const rule = readFileSync(code("engine/shaders.ts"), "utf8").match(/float order = floor\(p\.w\/10\.\)\/999\.[^]*?float since = played\*1\.12 - order;/);
  assert.ok(rule, "the shader lights them in order");
  for (const { repo, files, layers, commits } of projects) {
    const { scene } = core(repo, files, layers, commits, 3), { data, count } = scene.cloud, order = new Map();
    for (let i = 0; i < count; i++) if (data[i * 8 + 5] === 8) order.set(data[i * 8 + 6], Math.floor(data[i * 8 + 3] / 10) / 999);
    assert.equal(order.size, commits.length, "every commit has its place");
    for (const { total } of talliesOf(commits)) { const played = Math.fround(playedTo(total, commits.length)); assert.equal([...order.values()].filter((o) => played * 1.12 - o > 0).length, total, `${repo}: ${total} of ${commits.length}`); }
  }
});
