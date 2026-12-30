// node --test verify/lockers.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

/* the page is built without file endings in its imports, and with @ for src */
const base = process.env.SIGNAL ?? "../src/components/signal/", code = (file) => new URL(base + file, import.meta.url), src = new URL("../src/", import.meta.url).href;
registerHooks({ resolve: (what, from, next) => { const to = what.startsWith("@/") ? src + what.slice(2) : what; try { return next(to, from); } catch (error) { if (to === what && !what.startsWith(".")) throw error; return next(`${to}.ts`, from); } } });
const { along, Bank, CARD, CORD, DOORS, ENOUGH, nameIn, OPEN, PLATES, READ, SPARK, WIDEST } = await import(code("engine/bank.ts")), { UNITS } = await import(code("engine/rack.ts"));

const FRAMES = [1 / 144, 1 / 60, 1 / 20];
const run = (bank, seconds, dt = 1 / 60, each, still = false, here = true) => { for (let t = 0; t < seconds; t += dt) { bank.step(dt, still, here); each?.(t); } };
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
const PARTS = { reel: [60, 44, 2.3], cord: 5.4, travel: 17.4, slot: 56, rail: 48.5, lamps: [[8, 24, 0.4], [31, 24, 0.4], [54, 24, 0.4]], hooks: [30, 30, 30] };
const bankOf = (n = 3) => new Bank(Array.from({ length: n }, (_, i) => i * 23), PARTS);
const open = (bank) => bank.swing.map((v, i) => (v > ENOUGH ? i : -1)).filter((i) => i >= 0);
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

/* ── the card ── */
test("one door is open, the one that was asked for, and only after the card was read", () => {
  for (const dt of FRAMES) {
    const bank = bankOf(5);
    for (const door of [0, 3, 4, 1]) {
      const before = bank.swing[door];
      bank.open(door);
      let read = false;
      run(bank, 3, dt, () => {
        if (bank.card > READ) read = true;
        if (bank.swing[door] > before + 0.01) assert.ok(read, "the card goes first");
      });
      bank.swing.forEach((v, i) => assert.ok(near(v, i === door ? OPEN : 0), `door ${i} at ${v} when ${door} was asked for`));
      assert.ok(bank.card < 0.01, "the card is back up");
    }
    bank.open(null);
    run(bank, 3, dt);
    assert.ok(bank.swing.every((v) => v < 0.02) && bank.card < 0.01, "all shut, and the card hangs still");
  }
});
test("nothing goes before the lockers are in the picture", () => {
  const bank = bankOf();
  bank.open(1);
  run(bank, 2, 1 / 60, () => assert.ok(bank.card < 0.01 && bank.swing[1] < 0.01), false, false);
  run(bank, 2);
  assert.deepEqual(open(bank), [1]);
});
test("one pull of the card reads it once, and it has to go back up before the next", () => {
  const bank = bankOf();
  assert.equal(bank.slide(1), false, "a card that nobody holds is not read");
  bank.hold();
  const pull = (list) => list.map((to) => bank.slide(to)).filter(Boolean).length;
  assert.equal(pull([0.1, 0.4, READ - 0.01]), 0, "not far enough");
  assert.equal(pull([READ, 0.9, 1, 0.9, 0.7, 0.85, 1]), 1, "once, however it shakes at the bottom");
  assert.equal(pull([0.5, 0.9]), 0, "half way up is not enough");
  assert.equal(pull([0.1, 0.9]), 1, "up and down again");
  bank.drop();
  bank.hold(); // taken again while it is still far down
  run(bank, 0.2, 1 / 60, () => bank.slide(1));
  bank.drop();
  bank.hold();
  assert.equal(bank.slide(1), false, "it was caught at the bottom");
});
test("a card in the hand follows it and never leaves its way, and let go of it hangs still again", () => {
  for (const dt of FRAMES) {
    const bank = bankOf();
    bank.hold();
    run(bank, 0.5, dt, () => bank.slide(0.5));
    assert.ok(near(bank.card, 0.5));
    for (const to of [-8, 9, NaN]) { if (Number.isNaN(to)) continue; run(bank, 0.5, dt, () => bank.slide(to)); assert.ok(bank.card > -0.1 && bank.card < 1.1, `${bank.card}`); }
    bank.drop();
    run(bank, 6, dt, () => assert.ok(bank.card > -0.1 && bank.card < 1.1));
    assert.ok(near(bank.card, 0, 0.005));
    const at = bank.place([0, 0, 0]);
    run(bank, 0.5, dt);
    assert.ok(Math.hypot(...bank.place([0, 0, 0]).map((v, i) => v - at[i])) < 0.05, "it hangs still");
  }
});
test("a hand that has read the card does not send it down a second time", () => {
  const bank = bankOf();
  bank.hold();
  run(bank, 0.4, 1 / 60, () => { if (bank.slide(1)) bank.open(1); });
  bank.drop();
  let last = bank.card;
  run(bank, 3, 1 / 60, () => { assert.ok(bank.card <= last + 0.03, "only up"); last = bank.card; });
  assert.deepEqual(open(bank), [1]);
});
test("back at its reel the card swings a little from the knock, never far, and does not bounce down again", () => {
  for (const dt of FRAMES) {
    const bank = bankOf(), spin = new Float32Array(12), units = new Float32Array(UNITS * 2);
    bank.hold();
    run(bank, 0.5, dt, () => bank.slide(1));
    bank.drop();
    let most = 0, back = false;
    run(bank, 4, dt, () => {
      bank.write(spin, units);
      most = Math.max(most, Math.abs(bank.place([0, 0, 0])[0] - PARTS.reel[0]));
      if (bank.card < 0.01) back = true;
      if (back) assert.ok(bank.card < 0.08, `${bank.card}`);
    });
    assert.ok(back && most > 0.1 && most < 1.6, `it swings by ${most}`);
  }
});
test("a pointer that brushes past the card lets it swing a little, and it comes to rest", () => {
  const bank = bankOf(), spin = new Float32Array(12), units = new Float32Array(UNITS * 2), end = () => { bank.write(spin, units); return bank.place([0, 0, 0])[0] - PARTS.reel[0]; };
  for (let i = 0; i < 400; i++) { bank.brush(i % 50 < 25 ? 40 : -40); bank.step(1 / 60, false); assert.ok(Math.abs(end()) < 3, "never far"); }
  bank.brush(40);
  run(bank, 0.15);
  assert.ok(Math.abs(end()) > 0.1);
  run(bank, 6);
  assert.ok(Math.abs(end()) < 0.02, `straight under its reel: ${end()}`);
});

/* ── the doors ── */
test("a door in the hand follows it, stays within its frame, and pulls the next one past nothing", () => {
  for (const dt of FRAMES) {
    const bank = bankOf();
    bank.take(1);
    for (const to of [0.3, 1.5, 0.9, 7, -4]) {
      bank.turn(to);
      run(bank, 0.6, dt);
      assert.ok(near(bank.swing[1], Math.min(Math.max(to, 0), WIDEST)), `${bank.swing[1]} for ${to}`);
      assert.ok(bank.swing[0] === 0 && bank.swing[2] === 0, "the others stay");
    }
  }
});
test("let go of past half way it stays open and the other one shuts, before that it falls shut", () => {
  for (const dt of FRAMES) for (const [to, stays] of [[0.2, false], [ENOUGH - 0.1, false], [ENOUGH + 0.1, true], [1.7, true], [WIDEST, true]]) {
    const bank = bankOf();
    bank.open(0);
    run(bank, 3, dt);
    bank.take(2);
    bank.turn(to);
    run(bank, 1.5, dt);
    assert.equal(bank.let(), stays, `${to}`);
    const cards = [];
    run(bank, 3, dt, () => cards.push(bank.card));
    assert.deepEqual(open(bank), [stays ? 2 : 0], `${to}`);
    assert.ok(cards.every((c) => c < 0.01), "a door that a hand opened needs no card");
    bank.open(stays ? 2 : 0); // the page says the same once more
    run(bank, 1, dt, () => assert.ok(bank.card < 0.01));
  }
});
test("a door that is thrown goes on by itself, open or shut", () => {
  for (const [from, by, stays] of [[0, 0.09, true], [1.92, -0.14, false]]) {
    const bank = bankOf();
    if (from) { bank.open(1); run(bank, 3); }
    bank.take(1);
    let to = from;
    for (let i = 0; i < 9; i++) { to += by; bank.turn(to); bank.step(1 / 60, false); }
    assert.ok(from ? bank.swing[1] > ENOUGH : bank.swing[1] < ENOUGH, `still on this side: ${bank.swing[1]}`);
    assert.equal(bank.let(), stays);
    run(bank, 3);
    assert.deepEqual(open(bank), stays ? [1] : []);
  }
});
test("the open door pushed shut by hand leaves all of them shut", () => {
  const bank = bankOf();
  bank.open(1);
  run(bank, 3);
  bank.take(1);
  bank.turn(0.1);
  run(bank, 1);
  assert.equal(bank.let(), false);
  run(bank, 3);
  assert.deepEqual(open(bank), []);
  bank.open(1);
  run(bank, 3);
  assert.deepEqual(open(bank), [1], "and it can be opened again");
});
test("a door that is pointed at stands ajar and shuts again, and never shuts the open one", () => {
  const bank = bankOf();
  bank.open(0);
  run(bank, 3);
  bank.touch(1);
  run(bank, 2);
  assert.ok(bank.swing[1] > 0.1 && bank.swing[1] < 0.3 && near(bank.swing[0], OPEN));
  bank.touch(0);
  run(bank, 2);
  assert.ok(near(bank.swing[0], OPEN) && bank.swing[1] < 0.02);
});
test("whatever hands do, with fast or slow frames, everything stays in its place and comes to rest", () => {
  const spin = new Float32Array(12), units = new Float32Array(UNITS * 2);
  for (let round = 0; round < 60; round++) {
    const bank = bankOf();
    for (let i = 0; i < 260; i++) {
      const what = Math.floor(rnd() * 11), door = Math.floor(rnd() * 3);
      if (what === 0) bank.open(rnd() < 0.2 ? null : door);
      else if (what === 1) bank.take(door);
      else if (what === 2) bank.let();
      else if (what === 3) bank.hold();
      else if (what === 4) bank.drop();
      else if (what === 5) bank.touch(rnd() < 0.5 ? null : door);
      else if (what === 6) bank.brush(rnd() * 80 - 40);
      bank.turn(rnd() * 3 - 0.4);
      if (bank.slide(rnd() * 1.6 - 0.3)) bank.open(door);
      bank.step(rnd() < 0.1 ? 0.05 : 1 / 60, false, rnd() < 0.95);
      bank.write(spin, units);
      assert.ok(units.every(Number.isFinite) && spin.every((v) => v >= 0 && v <= 1));
      assert.ok(bank.swing.every((v) => v >= 0 && v <= WIDEST) && bank.card > -0.1 && bank.card < 1.1);
      for (let d = 0; d < 3; d++) assert.ok(Math.abs(units[(PLATES + d) * 2]) <= 0.27, "no plate goes through the wall");
    }
    bank.let(); bank.drop(); bank.touch(null);
    run(bank, 9);
    const at = [...bank.swing], card = bank.card;
    run(bank, 0.5);
    bank.write(spin, units);
    assert.ok(bank.swing.every((v, i) => near(v, at[i], 0.002) && (v < 0.01 || near(v, OPEN))) && near(bank.card, card, 0.002) && open(bank).length <= 1);
    for (let d = 0; d < 3; d++) assert.ok(Math.abs(units[(PLATES + d) * 2]) < 0.01, "the plates hang still");
  }
});
test("without motion a door is simply open, the card stays where it is, and a hand still moves both", () => {
  const bank = bankOf();
  bank.open(1);
  bank.step(1 / 60, true, true);
  assert.deepEqual(bank.swing, [0, OPEN, 0]);
  assert.equal(bank.card, 0);
  bank.take(2);
  bank.turn(1.2);
  bank.step(1 / 60, true, true);
  assert.equal(bank.swing[2], 1.2);
  assert.equal(bank.let(), true);
  bank.step(1 / 60, true, true);
  assert.deepEqual(bank.swing, [0, 0, OPEN]);
  bank.hold();
  assert.equal(bank.slide(0.9), true);
  bank.step(1 / 60, true, true);
  assert.equal(bank.card, 0.9);
  bank.drop();
  bank.step(1 / 60, true, true);
  assert.equal(bank.card, 0);
});

/* ── the light and the numbers ── */
test("the light runs from the reader over the doors to the lamp of the right door, then the door opens", () => {
  for (const door of [0, 1, 2]) {
    const bank = bankOf();
    bank.open(door);
    const seen = [];
    run(bank, 2, 1 / 120, () => { const { at, bright } = bank.light; assert.ok(bright >= 0 && bright <= 1); if (bank.swing[door] < 0.02) seen.push(at); });
    const lamp = PARTS.lamps[door], last = seen.at(-1);
    assert.ok(Math.hypot(last[0] - lamp[0], last[1] - lamp[1]) < 0.5, `it is at the lamp when the door goes: ${last}`);
    assert.ok(seen.some((p) => near(p[1], PARTS.rail, 0.5)), "along the rail");
    seen.slice(1).forEach((p, i) => assert.ok(Math.hypot(...p.map((v, a) => v - seen[i][a])) < 9, "without a jump"));
    run(bank, 2);
    assert.equal(bank.light.bright, 0, "and it goes out");
  }
  assert.deepEqual(along([[0, 0, 0], [2, 0, 0], [2, 2, 0]], 0.75), [2, 1, 0]);
  assert.deepEqual(along([[0, 0, 0], [0, 0, 0], [4, 0, 0]], 0.5), [2, 0, 0]);
});
test("the card, its cord and its light are drawn where the card is", () => {
  const spin = new Float32Array(12), units = new Float32Array(UNITS * 2), at = (row, k) => units[row * 12 + k], [x, y, z] = PARTS.reel;
  for (const deep of [0, 0.3, 0.6, 1]) {
    const bank = bankOf();
    bank.hold();
    run(bank, 1, 1 / 60, () => bank.slide(deep));
    bank.write(spin, units);
    const end = bank.place([0, 0, 0]), low = y - PARTS.cord - deep * PARTS.travel;
    assert.ok(near(end[0], x) && near(end[1], low) && near(end[2], z, 1e-6), `${end} at ${deep}`);
    assert.ok(near(at(CARD, 7), low) && near(at(CORD, 7), y, 1e-4) && near(at(CORD, 5), low - y), "the cord goes from the reel to the card");
    assert.ok(near(at(SPARK, 3), PARTS.slot, 1e-4) && near(at(SPARK, 7), low - 6) && near(at(SPARK, 11), z + 1.2, 1e-4), "the light in the slot goes down beside it");
    assert.ok(near(spin[SPARK], Math.min(deep * 4, 1)) && spin[CARD] === 1 && spin[CORD] === 1);
    const side = bank.place([3, -4, 0]).map((v, i) => v - end[i]);
    assert.ok(near(Math.hypot(...side), 5, 1e-6), "the card keeps its size");
    assert.ok(deep === 0 || near(side[2], 0, 1e-6), "in the reader it does not turn");
  }
});
test("a shut door gives a moving plate behind it a place to hang from, each door its own", () => {
  const spin = new Float32Array(12), units = new Float32Array(UNITS * 2), bank = new Bank([0, 23, 46], { ...PARTS, hooks: [30, 31, 32] });
  bank.open(1);
  let most = 0;
  run(bank, 1.2, 1 / 60, () => { bank.write(spin, units); most = Math.max(most, Math.abs(units[(PLATES + 1) * 2])); assert.ok(units[PLATES * 2] === 0 && units[(PLATES + 2) * 2] === 0, "only behind the door that moves"); });
  assert.ok(most > 0.04, `the plate swings when its door is thrown open: ${most}`);
  assert.deepEqual([0, 1, 2].map((d) => units[(PLATES + d) * 2 + 1]), [30, 31, 32]);
  assert.deepEqual([0, 1, 2].map((d) => units[d * 2]), [0, 23, 46]);
});
test("the same pull at any frame rate", () => {
  const ends = [1 / 240, 1 / 60, 1 / 30].map((dt) => { const bank = bankOf(); bank.open(1); const seen = []; let next = 0.2; for (let t = 0; t < 2.4; t += dt) { bank.step(dt, false); if (t + dt >= next - 1e-9) { seen.push(bank.swing[1], bank.card); next += 0.2; } } return seen; });
  for (const other of ends.slice(1)) ends[0].slice(0, other.length).forEach((v, i) => assert.ok(Math.abs(v - other[i]) < 0.22, `${i}: ${v} and ${other[i]}`));
});
test("the numbers for the graphics card stay inside their list and do not overlap", () => {
  const units = new Float32Array(UNITS * 2), spin = new Float32Array(12), bank = bankOf(90);
  assert.ok(PLATES >= DOORS && PLATES + DOORS <= SPARK * 6 && SPARK < CORD && CORD < CARD && (CARD + 1) * 6 <= UNITS);
  bank.open(80); // one of those that cannot move
  bank.take(80);
  run(bank, 2, 1 / 60, () => bank.turn(2));
  bank.write(spin, units);
  assert.equal(units.length, UNITS * 2);
  assert.equal(units[(DOORS - 1) * 2], (DOORS - 1) * 23);
  assert.ok(units.every(Number.isFinite) && bank.swing.every((v) => v === 0), "it is drawn shut, so it counts as shut");
});

/* ── the words on the plates ── */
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
