// node --test verify/pace.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { Pace, SIZES } from "../src/components/signal/engine/pace.ts";

/** Runs frames of the given length for some seconds and returns every size it went through. */
const run = (pace, ms, seconds) => {
  const seen = [pace.size];
  for (let t = 0; t < seconds * 1000; ) { const step = typeof ms === "function" ? ms(t) : ms; t += step; if (pace.frame(step / 1000)) seen.push(pace.size); }
  return seen;
};

test("a smooth picture stays at full sharpness", () => assert.deepEqual(run(new Pace(), 16.7, 60), [0]));
test("one late frame a second changes nothing", () => assert.deepEqual(run(new Pace(), (t) => (t % 1000 < 17 ? 50 : 16.7), 60), [0]));
test("late frames lower it step by step and never below the last size", () => assert.deepEqual(run(new Pace(), 40, 60), SIZES.map((_, i) => i)));
test("it comes back after a busy moment, also with a few late frames", () => {
  const p = new Pace();
  run(p, 40, 5);
  assert.ok(p.size > 0);
  run(p, (t) => (t % 2000 < 17 ? 40 : 16.7), 40);
  assert.equal(p.size, 0);
});
test("it does not go up and down forever on a slow device", () => {
  const p = new Pace(); // this device is only smooth at the third size
  let changes = 0;
  for (let i = 0; i < 60 * 600; i++) if (p.frame(p.size >= 2 ? 0.0167 : 0.034)) changes++;
  assert.ok(changes <= 6, `${changes} changes in ten minutes`);
  assert.equal(p.size, 2);
});
test("a tab that slept is not a slow device", () => assert.deepEqual(run(new Pace(), 4000, 60), [0]));
