// node --test verify/rack.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIM, HALF, layoutOf, PART, Rack, REACH, RINGS, SLOTS, TURN, UNITS } from "../src/components/signal/engine/rack.ts";

const YEARS = ["First Year", "First Year", "Second Year", "Second Year", "Open source", "Open source", "Open source", "Open source"];
const busy = [...Array(23).fill("First Year"), ...Array(9).fill("Third Year"), "Fourth Year"];
const settle = (rack, seconds = 4, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) rack.step(dt, false); };
const near = (a, b, e = 0.02) => Math.abs(a - b - Math.round((a - b) / (Math.PI * 2)) * Math.PI * 2) < e;

for (const [what, names] of [["the real projects", YEARS], ["a busy first year", busy], ["one project", ["Second Year"]], ["none", []]]) {
  test(`every project hangs once, in the ring of its own year: ${what}`, () => {
    const { rings, seats } = layoutOf(names);
    assert.deepEqual(rings.flatMap((r) => r.units).sort((a, b) => a - b), names.map((_, i) => i));
    rings.forEach((r, j) => r.units.forEach((u) => { assert.equal(names[u], r.name); assert.equal(seats[u].ring, j); }));
    assert.deepEqual([...new Set(rings.map((r) => r.name))], [...new Set(names)], "the order of the years is kept");
    for (const r of rings) {
      assert.ok(r.units.length > 0 && r.units.length < SLOTS, "no empty ring, and always one door that stays shut");
      const at = r.units.map((u) => seats[u].angle);
      at.forEach((a, i) => { if (i) assert.ok(Math.abs(a - at[i - 1] - TURN) < 1e-9, "one door apart"); });
      assert.ok(at.at(-1) - at[0] < Math.PI * 2 - TURN + 1e-9, "no two behind one door");
    }
  });
}

test("every project can be brought to the front, the short way, and only it is out", () => {
  const rack = new Rack(layoutOf(busy));
  busy.forEach((_, u) => {
    const { ring } = rack.layout.seats[u];
    if (u % 5 === 0) { rack.grab(ring); for (let i = 0; i < 9; i++) rack.drag(u % 2 ? 1.1 : -1.3, 1 / 60); rack.release(); settle(rack); } // also after someone has turned it round and round
    const from = rack.spin[ring];
    rack.choose(u);
    settle(rack);
    assert.ok(near(rack.angleOf(u), AIM), `${u} stands in front`);
    assert.ok(Math.abs(rack.spin[ring] - from) < Math.PI + 0.05, "never more than half a turn");
    assert.ok(rack.out[u] > 0.99);
    rack.out.forEach((v, k) => { if (k !== u) assert.ok(v < 0.01, `${k} is back in`); });
  });
  rack.choose(null);
  settle(rack);
  assert.ok(rack.out.every((v) => v < 0.01));
});

/** How far the nearest project of a ring stands from the front. */
const nearest = (rack, ring) => Math.min(...rack.layout.rings[ring].units.map((u) => Math.abs(Math.atan2(Math.sin(rack.angleOf(u)), Math.cos(rack.angleOf(u))))));

test("a ring that is let go stops with a project in front, never with shut doors only, however it is turned", () => {
  for (const names of [YEARS, busy, ["Second Year"]]) for (let by = -3.2; by <= 3.2; by += 0.1) for (const still of [false, true]) {
    const rack = new Rack(layoutOf(names));
    rack.layout.rings.forEach((_, ring) => {
      rack.grab(ring);
      rack.drag(by, 1 / 60);
      rack.release();
      if (still) rack.step(1 / 60, true); else settle(rack, 5);
      assert.ok(nearest(rack, ring) < TURN / 2 + 0.01, `ring ${ring} turned by ${by.toFixed(1)}: the nearest project is ${nearest(rack, ring).toFixed(2)} away`);
    });
  }
});

test("a ring that is let go stops on a door or between two projects, however hard it is thrown", () => {
  for (const throwBy of [0.01, -0.08, 0.6, -5]) {
    const rack = new Rack(layoutOf(YEARS));
    rack.grab(1);
    for (let i = 0; i < 5; i++) { rack.drag(throwBy, 1 / 60); rack.step(1 / 60, false); }
    const held = rack.spin[1];
    assert.ok(Math.abs(held - throwBy * 5) < 1e-9, "it follows the hand exactly");
    rack.release();
    settle(rack, 6);
    assert.ok(Math.abs(rack.spin[1] / TURN * 2 - Math.round(rack.spin[1] / TURN * 2)) < 0.02);
    assert.ok(nearest(rack, 1) < TURN / 2 + 0.01);
    assert.ok(rack.spin.every(Number.isFinite));
    assert.equal(rack.spin[0], 0, "the other rings do not move");
  }
});

test("a pointer only draws a unit out a little, and less than a chosen one", () => {
  const rack = new Rack(layoutOf(YEARS));
  rack.touch(3);
  settle(rack);
  assert.ok(rack.out[3] > 0.1 && rack.out[3] < 0.3);
  rack.choose(3);
  settle(rack);
  assert.ok(rack.out[3] > 0.99);
});

test("the dial ends in place, and with reduced motion it never moves on its own", () => {
  const rack = new Rack(layoutOf(YEARS));
  rack.deal();
  assert.ok(rack.spin.every((v) => Math.abs(v) > 1));
  settle(rack);
  assert.ok(rack.spin.every((v) => Math.abs(v) < 0.01));
  rack.choose(7);
  rack.step(1 / 60, true);
  assert.ok(near(rack.angleOf(7), AIM, 1e-9) && rack.out[7] === 1);
});

test("a slow device does not make it swing out of control", () => {
  const rack = new Rack(layoutOf(YEARS));
  rack.deal();
  rack.choose(0);
  for (let i = 0; i < 200; i++) { rack.step(0.05, false); assert.ok(rack.spin.every((v) => Math.abs(v) < 8)); }
  assert.ok(near(rack.angleOf(0), AIM));
});

test("pulling a unit out tells once it is really out, and not when another choice came first", async () => {
  const rack = new Rack(layoutOf(["First Year", "First Year", "Second Year"]));
  let told = 0;
  rack.pull(1).then(() => { told++; });
  for (let i = 0; i < 10; i++) rack.step(1 / 60, false);
  await null; await null;
  assert.equal(told, 0, "it spoke before the unit was out");
  for (let i = 0; i < 60; i++) rack.step(1 / 60, false);
  await null; await null;
  assert.equal(told, 1);
  assert.ok(rack.out[1] > 0.95);
  rack.pull(0).then(() => { told++; });
  rack.choose(null);
  for (let i = 0; i < 200; i++) rack.step(1 / 60, false);
  await null; await null;
  assert.equal(told, 1, "a unit that was put back opened its project");
});

test("a ring goes back to where a hand left it once nothing on it is chosen", () => {
  const rack = new Rack(layoutOf([...Array(5).fill("First Year"), "Second Year"]));
  rack.grab(0);
  for (let i = 0; i < 20; i++) { rack.drag(TURN / 10, 1 / 60); rack.step(1 / 60, false); }
  rack.release();
  settle(rack);
  const left = rack.spin[0];
  assert.ok(left > TURN, "the hand turned it");
  rack.choose(1);
  settle(rack);
  assert.ok(near(rack.angleOf(1), AIM) && !near(rack.spin[0], left));
  rack.choose(5);
  settle(rack);
  assert.ok(near(Math.sin(rack.spin[0] - left), 0) && Math.cos(rack.spin[0] - left) > 0.99, "choosing on another ring frees this one");
  rack.choose(null);
  settle(rack);
  assert.ok(near(rack.spin[1], 0), "back to the front");
});

test("a unit follows the hand that draws it, and nothing else moves", () => {
  for (const still of [false, true]) {
    const rack = new Rack(layoutOf(YEARS)), others = rack.spin.map((v) => v), ring = rack.layout.seats[3].ring;
    rack.touch(3); // the pointer is on it, so it is out a little already
    for (let i = 0; i < 90; i++) rack.step(1 / 60, still);
    const from = rack.out[3];
    rack.take(3);
    let last = from;
    for (const by of [0, 0.1, 0.3, 0.2, 0.5, 0.7]) {
      rack.draw(by);
      for (let i = 0; i < 30; i++) rack.step(1 / 60, still); // a hand that holds still keeps it where it is
      assert.ok(Math.abs(rack.out[3] - (from + by)) < 1e-9, `drawn by ${by} it is out by ${rack.out[3]}`);
      last = rack.out[3];
    }
    assert.ok(last > 0.8);
    rack.out.forEach((v, u) => { if (u !== 3) assert.ok(v < 1e-6, `${u} stays in`); });
    rack.spin.forEach((v, j) => { if (j !== ring) assert.ok(Math.abs(v - others[j]) < 1e-6, "the other rings stand still"); });
  }
});

test("a unit cannot be pushed in too far or torn off its rails, and is turned to the front when it is all the way out", () => {
  for (let u = 0; u < busy.length; u += 3) {
    const rack = new Rack(layoutOf(busy));
    rack.take(u);
    rack.draw(-3);
    assert.equal(rack.out[u], 0);
    rack.draw(1);
    assert.ok(near(rack.angleOf(u), AIM, 1e-6), `${u} stands in front`);
    for (const by of [1.2, 2, 50]) { rack.draw(by); assert.ok(rack.out[u] >= 1 && rack.out[u] <= 1.05 + 1e-9, `${by}: ${rack.out[u]}`); }
  }
});

test("let go past half way it opens, before that it slides back and its ring returns", () => {
  for (const by of [0, 0.2, HALF - 0.01, HALF + 0.01, 0.8, 1.4]) for (const u of [0, 3, 7]) {
    const rack = new Rack(layoutOf(YEARS)), { ring } = rack.layout.seats[u], from = rack.spin[ring];
    rack.take(u);
    rack.draw(by);
    assert.equal(rack.drop(), by > HALF, `drawn out by ${by}`);
    assert.equal(rack.drop(), false, "nothing is held any more");
    settle(rack);
    assert.ok(rack.out[u] < 0.01, "nobody opened it, so it is back in");
    assert.ok(near(rack.spin[ring], from), "the ring is where it was");
  }
});

test("a unit that was drawn out goes on from there when it opens", async () => {
  const rack = new Rack(layoutOf(YEARS));
  rack.take(5);
  rack.draw(0.6);
  assert.ok(rack.drop());
  let out = false, least = 1;
  rack.pull(5).then(() => { out = true; });
  for (let i = 0; i < 120; i++) { rack.step(1 / 60, false); least = Math.min(least, rack.out[5]); }
  await null;
  assert.ok(out, "it tells that it is out");
  assert.ok(least > 0.6, "it never goes back on the way");
});

test("the parts of a unit have numbers of their own, that no unit and no part shares", () => {
  const seen = new Set(Array.from({ length: UNITS }, (_, u) => u));
  for (const part of Object.values(PART)) for (let u = 0; u < UNITS; u++) { const id = u + part * UNITS; assert.ok(!seen.has(id)); seen.add(id); }
  /* what the graphics card is told is where the unit is, for as many as it has room for */
  const many = Array(80).fill(0).map((_, i) => `${i % 14}`), rack = new Rack(layoutOf(many)), spin = new Float32Array(RINGS), units = new Float32Array(UNITS * 2);
  rack.take(2);
  rack.draw(0.5);
  rack.write(spin, units);
  assert.ok(Math.abs(units[5] - 0.5 * REACH) < 1e-4 && Math.abs(units[4] - rack.angleOf(2)) < 1e-4);
});
