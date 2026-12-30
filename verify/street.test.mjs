// node --test verify/street.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

/* the page is built without file endings in its imports, and with @ for src */
const base = process.env.SIGNAL ?? "../src/components/signal/", code = (file) => new URL(base + file, import.meta.url), src = new URL("../src/", import.meta.url).href;
registerHooks({ resolve: (what, from, next) => { const to = what.startsWith("@/") ? src + what.slice(2) : what; try { return next(to, from); } catch (error) { if (to === what && !what.startsWith(".")) throw error; return next(`${to}.ts`, from); } } });
const { BOARD, CAR, DOWN, EDGE, GAP, HIGH, LONG, placeOf, SCREEN, SIDE, sideOf, STAND, UP, Walk, WALKER, warp } = await import(code("engine/walk.ts")), { UNITS } = await import(code("engine/rack.ts")), { KIND, STRIDE, turnOf } = await import(code("engine/cloud.ts"));

const run = (thing, seconds, dt = 1 / 60, each) => { for (let t = 0; t < seconds; t += dt) { thing.step(dt, false, true); each?.(); } };
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;

/* ── the street ── */
const COUNTS = [0, 1, 2, 3, 8, 20];
test("the camera stops straight in front of every board, near enough to fill the screen", () => {
  for (const n of COUNTS) for (let k = 1; k <= n; k++) {
    const walk = new Walk(n);
    walk.go(k);
    run(walk, 12);
    const v = walk.view(), { at, turn } = placeOf(k - 1);
    assert.equal(walk.stop, k - 1);
    at.forEach((p, i) => assert.ok(near(v.target[i], p, 0.3), `${n} boards, board ${k}`));
    assert.ok(near(v.yaw, -turn, 0.01) && near(v.pitch, 0, 0.01) && near(v.dist, STAND, 0.3));
  }
});
test("on the whole way the camera stays between the houses, above the road, and goes through no board", () => {
  for (const n of COUNTS) {
    const walk = new Walk(n), boards = Array.from({ length: n }, (_, k) => placeOf(k));
    let before = null;
    for (walk.at = 0; walk.at <= n; walk.at += 0.004) {
      const [x, y, z] = walk.eye(), v = walk.view();
      assert.ok(Math.abs(x) < EDGE - 14, `x ${x} at ${walk.at}`);
      assert.ok(y > 9 && y < 60, `y ${y} at ${walk.at}`);
      assert.ok([v.yaw, v.pitch, v.dist, ...v.target].every(Number.isFinite) && v.dist > 20 && Math.abs(v.yaw) < 0.9);
      if (before) assert.ok(Math.hypot(x - before[0], y - before[1], z - before[2]) < 1.4, "no jumps");
      before = [x, y, z];
      for (const { at: [bx, by, bz], turn } of boards) { // in the board's own directions: along it, up it, and off it
        const dx = x - bx, dz = z - bz, along = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)), off = Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn));
        const gap = Math.max(along - BOARD / 2, Math.abs(y - by) - 16, off - 2);
        assert.ok(gap > 3, `${n} boards: ${gap.toFixed(1)} from a board at ${walk.at.toFixed(2)}`);
      }
    }
  }
});
test("no board stands between the camera and the board it looks at", () => {
  for (const n of [2, 3, 8]) for (let k = 1; k < n; k++) {
    const walk = new Walk(n);
    walk.at = k + 1;
    const e = walk.eye(), { at } = placeOf(k), old = placeOf(k - 1);
    assert.ok(e[2] < old.at[2] - 3, `the camera is past board ${k} when it looks at the next one (${e[2].toFixed(0)} and ${old.at[2]})`);
    assert.ok(e[2] > at[2]);
  }
});
test("letting go between two boards goes on to the next one that way, and it always comes to rest at a stop", () => {
  for (const dt of [1 / 144, 1 / 30]) for (const [by, times, want] of [[0.05, 6, 1], [0.05, 1, 0], [0.09, 13, 2], [0.2, 40, 3]]) {
    const walk = new Walk(3);
    for (let i = 0; i < times; i++) { walk.scroll(by); run(walk, 0.05, dt); }
    run(walk, 9, dt);
    assert.ok(near(walk.at, want, 0.005), `${times} times ${by}: ${walk.at}`);
  }
  const walk = new Walk(3);
  walk.go(3); run(walk, 9);
  walk.scroll(-0.3); run(walk, 9);
  assert.ok(near(walk.at, 2, 0.005), "back is the board before");
});
test("a scroll is refused only at the two ends, so the page can go on from there", () => {
  const walk = new Walk(2);
  assert.equal(walk.scroll(-0.1), false);
  let used = 0;
  while (walk.goal < 2 && walk.scroll(0.1)) used++;
  assert.ok(used >= 20 && walk.goal === 2);
  run(walk, 9);
  assert.equal(walk.scroll(0.1), false);
  assert.equal(walk.scroll(-0.1), true);
  assert.equal(new Walk(0).scroll(1), false, "a street without boards has nowhere to go");
});
test("the walker walks: never overtaken, never through a wall, feet still when standing", () => {
  for (const n of [1, 2, 8]) {
    const walk = new Walk(n);
    for (const stop of [n, 0, 1, n]) {
      walk.go(stop);
      run(walk, 30, 1 / 60, () => {
        assert.ok(walk.eye()[2] - walk.walker.z > 40, `the walker is ${walk.eye()[2] - walk.walker.z} ahead`);
        assert.ok(Math.abs(walk.walker.x) < KERBS, "on the road or its edge");
      });
      assert.ok(walk.walker.stride < 0.02, "standing still");
      assert.ok(near(walk.walker.turn, 0, 0.05), "and looking down the street");
    }
  }
});
const KERBS = 24;
test("the car keeps to its own lane and comes again and again", () => {
  const walk = new Walk(2), units = new Float32Array(UNITS * 2);
  let passed = 0, was = walk.car;
  run(walk, 70, 1 / 30, () => {
    walk.write(new Float32Array(12), units);
    if (walk.car < was - 50) passed++;
    was = walk.car;
    assert.ok(units[CAR * 2] < -5 && units[CAR * 2] > -KERBS + 7);
    assert.equal(units[WALKER * 2], Math.fround(walk.walker.x));
  });
  assert.ok(passed >= 3, `${passed} times`);
});
test("the same walk at any frame rate", () => {
  const seen = [1 / 144, 1 / 60, 1 / 24].map((dt) => { const walk = new Walk(3); walk.go(2); run(walk, 0.8, dt); return walk.at; });
  assert.ok(Math.max(...seen) - Math.min(...seen) < 0.12, seen.join(" "));
});
test("without motion the camera is simply there", () => {
  const walk = new Walk(2);
  walk.go(2);
  walk.step(1 / 60, true, true);
  assert.equal(walk.at, 2);
  assert.equal(walk.stop, 1);
  assert.equal(walk.walker.stride, 0);
});

test("a photo is laid exactly over the four corners of its board", () => {
  for (const corners of [[[10, 20], [300, 30], [290, 200], [15, 180]], [[0, 0], [100, 0], [100, 50], [0, 50]], [[500, 100], [900, 60], [910, 400], [495, 330]]]) {
    const m = warp(640, 360, corners);
    [[0, 0], [640, 0], [640, 360], [0, 360]].forEach(([x, y], i) => {
      const w = m[3] * x + m[7] * y + m[15];
      assert.ok(near((m[0] * x + m[4] * y + m[12]) / w, corners[i][0], 1e-6) && near((m[1] * x + m[5] * y + m[13]) / w, corners[i][1], 1e-6));
    });
  }
});
test("boards hang on both sides in turn, clear of the walls and of a walker's head", () => {
  for (let k = 0; k < 12; k++) {
    const { at: [x], turn } = placeOf(k);
    assert.equal(sideOf(k), k % 2 ? -1 : 1);
    assert.ok(Math.abs(x) + (BOARD / 2) * Math.cos(turn) < EDGE + 3 && HIGH - 16 > 18);
  }
  assert.ok(GAP > STAND + 20);
});
test("pointing at a screen lights nothing that moves", () => {
  /* the car and the walker use three numbers each */
  for (const first of [CAR, WALKER]) assert.ok(first + 2 < SCREEN);
});
test("a long scroll leaves the street only after the last screen was reached", () => {
  const w = new Walk(2);
  while (w.goal < 2) w.scroll(0.4);
  assert.equal(w.scroll(0.4), true, "still on the way");
  run(w, 12);
  assert.equal(w.stop, 1);
  assert.equal(w.scroll(0.4), false, "arrived");
  while (w.goal > 0) w.scroll(-0.4);
  assert.equal(w.scroll(-0.4), true, "still on the way back");
});

/* ── looking around ── */
const FRAMES = [1 / 144, 1 / 60, 1 / 20];
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
/** Where the camera stands, worked out from what the stage is told. */
const eyeOf = ({ target: [x, y, z], yaw, pitch, dist }) => [x - Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist];
test("a head turns only so far: never backwards, however wild the hand is, and the feet stay where the walk has them", () => {
  for (const dt of FRAMES) {
    const walk = new Walk(3);
    for (let i = 0; i < 900; i++) {
      if (i % 90 === 0) walk.hold();
      if (i % 90 < 50) walk.turn((rnd() - 0.5) * 2.4, (rnd() - 0.5) * 2.4, dt);
      if (i % 90 === 50) walk.let();
      if (i % 200 === 199) walk.scroll(rnd() * 1.6 - 0.4);
      walk.step(dt, false, true);
      const v = walk.view(), e = eyeOf(v), feet = walk.eye();
      assert.ok(Math.abs(v.yaw) <= SIDE + 1e-6 && v.pitch >= -UP - 1e-6 && v.pitch <= DOWN + 1e-6, `yaw ${v.yaw}, pitch ${v.pitch}`);
      e.forEach((p, k) => assert.ok(near(p, feet[k], 1e-6), "the eye does not move"));
    }
  }
});
test("the head follows the hand, goes on a little when it is let go, comes to rest and stays there", () => {
  for (const dt of FRAMES) {
    const walk = new Walk(2), from = walk.view().yaw;
    walk.hold();
    for (let t = 0; t < 0.3; t += dt) { walk.turn(1.2 * dt, 0, dt); walk.step(dt, false, true); }
    const held = walk.view().yaw - from;
    assert.ok(near(held, 0.36, 0.07), `${held}`);
    walk.let();
    run(walk, 3, dt);
    const rest = walk.view().yaw - from;
    assert.ok(rest > held + 0.04 && rest < held + 0.4, `${held} then ${rest}`);
    run(walk, 6, dt);
    assert.ok(near(walk.view().yaw - from, rest, 1e-3), "it does not creep back or away");
  }
});
test("who walks on looks ahead again, so a photo is straight before them. Who holds on keeps looking", () => {
  for (const go of [(w) => w.go(1), (w) => { while (w.goal < 1) w.scroll(0.5); }]) for (const holds of [false, true]) {
    const walk = new Walk(2);
    walk.hold();
    walk.turn(-0.5, 0.2, 0.1);
    if (!holds) walk.let();
    go(walk);
    run(walk, 8);
    const turned = Math.abs(walk.view().yaw + placeOf(0).turn);
    assert.equal(walk.stop, 0);
    assert.ok(holds ? turned > 0.3 : turned < 1e-3, `${holds} ${turned}`);
  }
});
test("without motion a turned head stays as it was turned, and looks ahead after the next step", () => {
  const walk = new Walk(2);
  walk.hold(); walk.turn(0.4, 0, 0.5); walk.let();
  const yaw = walk.view().yaw;
  for (let i = 0; i < 60; i++) walk.step(1 / 60, true, true);
  assert.equal(walk.view().yaw, yaw);
  walk.go(1);
  walk.step(1 / 60, true, true);
  assert.ok(near(walk.view().yaw, -placeOf(0).turn, 1e-9));
});
test("the lens is focused on what is ahead, and on the houses for someone who turned to them", () => {
  const walk = new Walk(2);
  assert.equal(walk.front, 0);
  for (const way of [-1, 1]) {
    walk.look.yaw = 0;
    walk.hold(); walk.turn(way * 2, 0, 0.5);
    const { yaw, dist } = walk.view(), [x] = walk.eye(), wall = (EDGE - way * x) / Math.abs(Math.sin(yaw));
    assert.ok(near(dist - walk.front, wall, 0.01), `${dist - walk.front} and ${wall}`);
  }
});

/* ── the screens ── */
test("the first screen comes on once the street is there, the others only when someone comes near", () => {
  for (const dt of FRAMES) {
    const walk = new Walk(3);
    run(walk, 2, dt, null, false);
    for (let t = 0; t < 2; t += dt) walk.step(dt, false, false);
    const early = new Walk(3);
    for (let t = 0; t < 3; t += dt) early.step(dt, false, false);
    assert.deepEqual(early.power, [0, 0, 0], "nothing happens behind the curtain");
    assert.deepEqual(walk.power, [1, 0, 0]);
    walk.go(1);
    run(walk, 9, dt);
    assert.deepEqual(walk.power, [1, 0, 0], "the second waits");
  }
});
test("who stops at a screen finds it on, and one that is far behind the walk back is off", () => {
  for (const dt of FRAMES) for (const n of [1, 2, 3]) {
    const walk = new Walk(n);
    for (let k = 1; k <= n; k++) { walk.go(k); let came = 0; for (let t = 0; t < 12; t += dt) { walk.step(dt, false, true); if (walk.stop === k - 1) came += dt; if (came > 1) assert.equal(walk.power[k - 1], 1, `screen ${k} of ${n}`); } assert.ok(came > 2); }
    walk.go(0);
    run(walk, 12, dt);
    walk.power.forEach((v, k) => assert.equal(v, k ? 0 : 1));
  }
});
test("a screen wakes up slowly enough to be seen, goes off faster, and is off again one stop back", () => {
  for (const dt of FRAMES) {
    const walk = new Walk(3), took = (k, to) => { let t = 0; while (walk.power[k] !== to && t < 20) { const was = walk.power[k]; walk.step(dt, false, true); if (walk.power[k] !== was) t += dt; else if (t) assert.fail("it stops half way"); } return t; };
    assert.ok(near(took(0, 1), 1.2, 0.06));
    walk.go(2);
    assert.ok(near(took(1, 1), 1.2, 0.06));
    run(walk, 8, dt);
    walk.go(1);
    assert.ok(near(took(1, 0), 0.5, 0.06));
    run(walk, 8, dt);
    assert.equal(walk.stop, 0);
    assert.deepEqual(walk.power, [1, 0, 0]);
  }
});
test("a screen goes on once and off once, without flicker, however slowly one passes it", () => {
  const walk = new Walk(3), ways = [0, 0, 0], last = [0, 0, 0], sign = [0, 0, 0];
  const look = (each) => { walk.power.forEach((v, k) => { assert.ok(v >= 0 && v <= 1); const s = Math.sign(v - last[k]); if (s && s !== sign[k]) { ways[k]++; sign[k] = s; } last[k] = v; }); each?.(); };
  for (let i = 0; i <= 1500; i++) { walk.at = walk.goal = (i / 1500) * 3; walk.speed = 0; walk.step(1 / 60, false, true); look(); }
  assert.deepEqual(ways, [1, 1, 1]);
  /* swaying to and fro at the border does not switch it */
  const w = new Walk(2);
  let flips = 0, was = 0;
  for (let i = 0; i < 900; i++) { w.at = w.goal = 1.3 + Math.sin(i / 20) * 0.1; w.step(1 / 60, false, true); if (Math.abs(w.power[1] - was) > 0 && w.power[1] < was) flips++; was = w.power[1]; }
  assert.equal(flips, 0);
});
test("without motion a screen is simply on or off", () => {
  const walk = new Walk(3);
  walk.step(1 / 60, true, true);
  assert.deepEqual(walk.power, [1, 0, 0]);
  walk.go(3);
  walk.step(1 / 60, true, true);
  assert.deepEqual(walk.power, [1, 1, 1]);
});
test("each screen has a number of its own that the car and the walker never touch", () => {
  const walk = new Walk(LONG), units = new Float32Array(UNITS * 2).fill(-7);
  walk.go(LONG);
  run(walk, 14);
  walk.write(null, units);
  for (let k = 0; k < LONG; k++) assert.equal(units[(SCREEN + k) * 2], 1);
  assert.ok(units.slice((SCREEN + LONG) * 2).every((v) => v === -7) && SCREEN + LONG <= UNITS);
  /* the turn in which a light comes on is told in its id, and never makes it part of another screen, or stops it from being pointed at */
  for (let k = 0; k < LONG; k++) for (let t = -0.2; t <= 1.2; t += 0.05) { const id = Math.fround(turnOf(SCREEN + k, t)); assert.equal(Math.floor(id + 0.5), SCREEN + k); assert.ok(Math.abs(id - SCREEN - k) < 0.25); }
});

/* ── the drawing, with a stand-in for the canvas that writes down every word ── */
const words = new Set();
globalThis.document = { createElement: () => { const canvas = { width: 0, height: 0, getContext: () => ({ canvas, measureText: (t) => ({ width: t.length * 20, actualBoundingBoxAscent: 30, actualBoundingBoxDescent: 4 }), fillText: (t) => words.add(t.trim()), drawImage() {}, clearRect() {}, fillRect() {}, getImageData: (x, y, w, h) => ({ width: w, height: h, data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => ((i >> 4) % 5 < 2 ? 255 : 0)) }) }) }; return canvas; } };
const { street } = await import(code("scenes/street.ts"));
const POSTERS = [{ title: "First prize", date: "May 2026", photo: { width: 1200, height: 800 } }, { title: "Second prize", date: "", photo: null }, { title: "Third prize", date: "May 2024", photo: { width: 800, height: 1200 } }];
test("a street of any length fits into the lights there are, and nothing is written on it that is not in the CMS", async () => {
  for (const [most, narrow] of [[230_000, false], [100_000, true]]) for (let n = 1; n <= LONG; n++) {
    words.clear();
    const drawing = street("street", POSTERS.slice(0, n), "Arial", most, narrow);
    let parts = 1, part = drawing.next();
    while (!part.done) { parts++; part = drawing.next(); }
    const { scene: { cloud }, boards } = part.value;
    assert.ok(cloud.count <= most && cloud.count > most * 0.8, `${cloud.count} of ${most}`);
    assert.equal(boards.length, n);
    assert.ok(parts > n + 4, "it can be drawn in parts");
    const all = POSTERS.slice(0, n).map((p) => `${p.title} ${p.date}`).join(" ");
    for (const w of words) assert.ok(all.includes(w), `"${w}" is nowhere in the CMS`);
    assert.ok(words.size >= n);
    let shine = 0;
    for (let i = 0; i < cloud.count; i++) {
      const at = i * STRIDE, kind = cloud.data[at + 5], id = cloud.data[at + 6], y = cloud.data[at + 1];
      assert.ok(Number.isFinite(cloud.data[at] + y + cloud.data[at + 2] + cloud.data[at + 3] + cloud.data[at + 4]));
      if (kind === KIND.screen || kind === KIND.mirror) { shine++; const k = Math.floor(id + 0.5) - SCREEN; assert.ok(k >= 0 && k < n); if (kind === KIND.mirror) assert.ok(y < 0, "a mirror image is under the road"); }
    }
    assert.ok(shine > 3000 * n);
  }
});
test("a drawing never keeps the page waiting for much longer than half a frame, and comes out whole", async () => {
  const { unhurried } = await import(code("engine/cloud.ts"));
  const busy = (ms) => { const from = performance.now(); while (performance.now() - from < ms); };
  let since = performance.now(), longest = 0, rests = 0;
  const stop = () => { longest = Math.max(longest, performance.now() - since); };
  function* drawing() { for (let i = 0; i < 60; i++) { busy(1); yield; } return "whole"; }
  const made = await unhurried(drawing(), async () => { stop(); rests++; await new Promise((go) => setTimeout(go)); since = performance.now(); });
  stop();
  assert.equal(made, "whole");
  assert.ok(rests >= 6 && rests < 12, `${rests} rests`);
  assert.ok(longest < 30, `${longest} ms in one go`);
});
