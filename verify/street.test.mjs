// node --test verify/street.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { Bank, CARD, DOORS, nameIn, OPEN } from "../src/components/signal/engine/bank.ts";
import { BOARD, CAR, EDGE, GAP, HIGH, placeOf, SCREEN, sideOf, STAND, Walk, WALKER, warp } from "../src/components/signal/engine/walk.ts";
import { UNITS } from "../src/components/signal/engine/rack.ts";

const run = (thing, seconds, dt = 1 / 60, each) => { for (let t = 0; t < seconds; t += dt) { thing.step(dt, false, true); each?.(); } };
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;

/* ── the lockers ── */
test("one door is open, the one that was asked for, and only after the card was read", () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
    const bank = new Bank([0, 0, 22, 22, 44]);
    for (const door of [0, 3, 4, 1]) {
      bank.open(door);
      let read = false;
      run(bank, 3, dt, () => {
        if (bank.card < 0.1) read = true;
        if (bank.swing[door] > 0.2) assert.ok(read, "the card goes first");
        bank.swing.forEach((v) => assert.ok(v >= 0 && v < OPEN + 0.5, `no door goes through its frame: ${v}`));
      });
      bank.swing.forEach((v, i) => assert.ok(near(v, i === door ? OPEN : 0), `door ${i} at ${v} when ${door} was asked for`));
    }
    bank.open(null);
    run(bank, 3, dt);
    assert.ok(bank.swing.every((v) => v < 0.02) && bank.card > 0.98, "all shut, and the card is back");
  }
});
test("a door that is pointed at stands ajar and shuts again, and never shuts the open one", () => {
  const bank = new Bank([0, 0]);
  bank.open(0);
  run(bank, 3);
  bank.touch(1);
  run(bank, 2);
  assert.ok(bank.swing[1] > 0.1 && bank.swing[1] < 0.3 && near(bank.swing[0], OPEN));
  bank.touch(0);
  run(bank, 2);
  assert.ok(near(bank.swing[0], OPEN) && bank.swing[1] < 0.02);
});
test("without motion a door is simply open", () => {
  const bank = new Bank([0, 0]);
  bank.open(1);
  bank.step(1 / 60, true, true);
  assert.deepEqual(bank.swing, [0, OPEN]);
});
test("the numbers for the graphics card stay inside their list", () => {
  const units = new Float32Array(UNITS * 2), bank = new Bank(Array.from({ length: 90 }, (_, i) => i));
  assert.ok(CARD < UNITS && DOORS <= CARD);
  bank.open(80); // one of those that cannot move
  run(bank, 2);
  bank.write(new Float32Array(12), units);
  assert.equal(units.length, UNITS * 2);
  assert.equal(units[(DOORS - 1) * 2], DOORS - 1);
  assert.ok(units.every(Number.isFinite));
});

const REAL = [
  ["Collaborated with a development team to build the Attendance Management System for the Institute of Computing, effectively streamlining student tracking.", "Attendance Management System"],
  ["Co-developed an automated Locker Management System, optimizing resource allocation and improving overall administrative efficiency.", "Locker Management System"],
  ["Led weekly meetings and wrote the minutes.", null],
  ["Data Entry for the office", null],
  ["Worked with React, Next.js and Supabase", null],
  ["", null]
];
test("the words on a door are words of the sentence, or there are none", () => {
  for (const [point, name] of REAL) assert.equal(nameIn(point), name, point);
  const bits = ["the", "Data", "Entry", "a", "System,", "of", "Queue.", "B2B", "é", "Über", "—", "x", "Clinic"];
  for (let i = 0; i < 4000; i++) {
    const text = Array.from({ length: 1 + (i % 11) }, (_, k) => bits[(i * 7 + k * k * 5 + (i >> 3)) % bits.length]).join(" "), name = nameIn(text);
    if (name !== null) { assert.ok(text.includes(name), `${name} | ${text}`); assert.ok(name.split(" ").length > 1); assert.ok(!text.startsWith(name + " ") || text.indexOf(name, 1) > 0, "not the first word"); }
  }
});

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
