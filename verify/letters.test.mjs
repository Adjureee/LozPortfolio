// node --test verify/letters.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

/* the page is built without file endings in its imports */
const base = process.env.SIGNAL ?? "../src/components/signal/", code = (file) => new URL(base + file, import.meta.url);
registerHooks({ resolve: (what, from, next) => { try { return next(what, from); } catch (error) { if (!what.startsWith(".")) throw error; return next(what + ".ts", from); } } });
const { ACROSS, BACK, COME, CUP, DARK, DOWN, Letters, MOST, OFF, ROW, seat } = await import(code("engine/letters.ts"));

const FRAMES = [1 / 144, 1 / 60, 1 / 20];
const run = (letters, seconds, dt = 1 / 60, each, still = false) => { for (let t = dt; t < seconds + 1e-9; t += dt) { letters.step(dt, still); each?.(t); } };
const inHand = (l) => l.ways.filter((v) => v === 1).length, away = (l) => l.ways.filter((v) => v > 1).length, none = (l) => l.ways.every((v) => v === 0);
const firsts = (l, n) => l.ways.every((v, i) => v === (i < n ? 1 : 0));
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const eye = (at = [7, -4, 180], way = (x, y) => [x / 500, -y / 500, -2]) => ({ ray: (x, y) => [at, way(x, y)] });
const told = (l, e = eye()) => { const units = new Float32Array(128); l.write(new Float32Array(12), units, e); return units; };

test("there is one light for each letter in the form, whatever is typed, deleted or pasted", () => {
  for (const dt of FRAMES) {
    const letters = new Letters();
    for (const n of [1, 2, 3, 40, 41, 300, 299, 12, 854, 0, 500, 7]) {
      letters.type(n);
      run(letters, 4, dt);
      assert.ok(firsts(letters, n), `${n} letters, ${inHand(letters)} lights`);
      assert.equal(letters.count, n);
    }
  }
  for (let round = 0; round < 30; round++) {
    const letters = new Letters();
    let n = 0;
    for (let k = 0; k < 60; k++) { n = Math.max(0, Math.min(MOST, n + Math.round((rnd() - 0.4) * (rnd() < 0.1 ? 400 : 4)))); letters.type(n); run(letters, rnd() * 0.3, FRAMES[k % 3]); }
    run(letters, 4);
    assert.ok(firsts(letters, n));
  }
});
test("a wrong number breaks nothing", () => {
  const letters = new Letters();
  for (const [told, shown] of [[-3, 0], [NaN, 0], [2.9, 2], [99999, MOST], [undefined, 0]]) { letters.type(told); run(letters, 4); assert.ok(firsts(letters, shown)); }
});
test("a letter sets out at once and is there in under a second, a deleted one is back sooner, and a full form is there in three", () => {
  for (const dt of FRAMES) {
    const letters = new Letters();
    letters.type(1);
    letters.step(dt, false);
    assert.ok(letters.ways[0] > 0);
    let t = dt;
    while (letters.ways[0] < 1) { letters.step(dt, false); t += dt; }
    assert.ok(near(t, COME, 0.06) && t < 1);
    letters.type(0);
    t = 0;
    while (letters.ways[0] > 0) { letters.step(dt, false); t += dt; }
    assert.ok(near(t, BACK, 0.06) && t < 0.5);
    letters.type(MOST);
    run(letters, 3, dt);
    assert.equal(inHand(letters), MOST);
  }
});
test("a pasted text comes as a stream, in the order it is written", () => {
  const letters = new Letters();
  letters.type(400);
  run(letters, 0.3);
  assert.ok(letters.ways[0] > 0.3 && letters.ways[399] === 0);
  run(letters, 3, 1 / 60, () => { for (let i = 1; i < 400; i++) assert.ok(letters.ways[i] <= letters.ways[i - 1]); });
});
test("no light jumps, also when one changes one's mind half way", () => {
  for (const dt of FRAMES) {
    const letters = new Letters(), most = dt / BACK + 1e-6;
    let before = letters.ways.slice();
    for (let k = 0; k < 400; k++) {
      if (rnd() < 0.2) letters.type(Math.floor(rnd() * 60));
      letters.step(dt, false);
      letters.ways.forEach((v, i) => assert.ok(Math.abs(v - before[i]) <= most, `${i}: ${before[i]} to ${v}`));
      before = letters.ways.slice();
    }
  }
});

/* ── sending ── */
test("nothing flies off before the server has said yes: not while writing, not while it is on its way, not after a no", () => {
  const letters = new Letters(), stay = () => assert.equal(away(letters), 0);
  letters.type(120);
  run(letters, 3, 1 / 60, stay);
  letters.hold(true);
  run(letters, 30, 1 / 20, stay);
  assert.ok(told(letters)[2] > 0.95, "they draw together while nobody has answered");
  letters.hold(false);
  run(letters, 30, 1 / 20, stay);
  assert.ok(told(letters)[2] < 0.05, "and stand as before after a no");
  assert.ok(firsts(letters, 120));
});
test("after a yes every light of the message flies off once, in the order it was written, and the hand is empty", () => {
  for (const dt of FRAMES) for (const n of [1, 27, 176, MOST]) {
    const letters = new Letters(), left = Array(n).fill(0), gone = Array(n).fill(0);
    letters.type(n);
    run(letters, 4, dt);
    letters.send();
    assert.equal(letters.count, 0);
    let before = letters.ways.slice();
    run(letters, 3.8, dt, (t) => {
      letters.ways.forEach((v, i) => {
        if (i >= n) return assert.equal(v, 0);
        assert.ok(v >= before[i] || v === 0, "never back into the hand");
        if (before[i] === 1 && v > 1) { assert.equal(left[i], 0); left[i] = t; }
        if (before[i] > 1 && v === 0) gone[i] = t;
        if (i && v > 0 && before[i - 1] > 0 && letters.ways[i - 1] > 0) assert.ok(letters.ways[i - 1] >= v);
      });
      before = letters.ways.slice();
    });
    const wait = Math.min(0.03 * n, 1.3);
    assert.ok(left.every((t, i) => !i || t >= left[i - 1]) && near(left[n - 1] - left[0], wait, 0.04 + 2 * dt), `one after the other: ${left[n - 1] - left[0]}`);
    assert.ok(left.every(Boolean) && gone.every((t, i) => near(t - left[i], OFF, 2.1 * dt + 0.01)));
    assert.ok(none(letters));
  }
});
test("letters that are still coming in when it is sent arrive first and then leave with the others", () => {
  const letters = new Letters(), seen = Array(50).fill(0);
  letters.type(50);
  run(letters, 0.5);
  const under = letters.ways.filter((v) => v > 0).length;
  assert.ok(under > 5 && letters.ways.slice(0, 50).some((v) => v > 0 && v < 1));
  letters.send();
  run(letters, 5, 1 / 60, () => letters.ways.forEach((v, i) => { if (v > 1) seen[i] = 1; }));
  assert.equal(seen.reduce((a, b) => a + b), under);
  assert.ok(none(letters));
});
test("a letter that was deleted right before is not sent with the others", () => {
  const letters = new Letters(), seen = Array(MOST).fill(0);
  letters.type(20);
  run(letters, 3);
  letters.type(15);
  run(letters, 0.2);
  assert.ok(letters.ways[17] > 0 && letters.ways[17] < 1, `half way back: ${letters.ways[17]}`);
  letters.send();
  run(letters, 5, 1 / 60, () => letters.ways.forEach((v, i) => { if (v > 1) seen[i] = 1; }));
  assert.equal(seen.lastIndexOf(1), 14);
  assert.ok(none(letters));
});
test("a second message does not stop what still flies of the first", () => {
  const letters = new Letters();
  letters.type(60);
  run(letters, 4);
  letters.send();
  run(letters, 1);
  letters.type(80);
  run(letters, 0.9);
  const flying = letters.ways.slice();
  assert.ok(away(letters) > 10);
  letters.send();
  letters.step(1 / 60, false);
  flying.forEach((v, i) => { if (v > 1) assert.ok(letters.ways[i] > v || letters.ways[i] === 0, `${i} stands still`); });
});
test("the next message can be written while the last one flies off", () => {
  for (const wait of [0, 0.4, 1.5]) {
    const letters = new Letters();
    letters.type(200);
    run(letters, 4);
    letters.send();
    run(letters, wait);
    letters.type(9);
    let least = 9, before = letters.ways.slice();
    run(letters, 5, 1 / 60, () => { letters.ways.forEach((v, i) => assert.ok(!(before[i] > 1 && v > 0 && v <= 1), "one that flies is not called back")); before = letters.ways.slice(); least = Math.min(least, letters.count); });
    assert.equal(least, 9);
    assert.ok(firsts(letters, 9));
    letters.send();
    run(letters, 4);
    assert.ok(none(letters));
  }
});
test("sending an empty hand does nothing", () => {
  const letters = new Letters();
  letters.send();
  run(letters, 1);
  assert.ok(none(letters));
  letters.type(3);
  run(letters, 2);
  assert.ok(firsts(letters, 3));
});
test("with less motion the lights are simply there, and simply gone", () => {
  const letters = new Letters();
  letters.type(133);
  letters.step(1 / 60, true);
  assert.ok(firsts(letters, 133));
  assert.ok(near(letters.others, DARK, 1e-9));
  letters.send();
  letters.step(1 / 60, true);
  assert.ok(none(letters));
  letters.step(1 / 60, true);
  assert.equal(letters.others, 1);
});

/* ── the hand ── */
test("the first letter turns the hand down, more letters light it more, and it is itself again when they are gone", () => {
  const letters = new Letters();
  let last = 0;
  assert.deepEqual([letters.others, letters.front], [1, 0]);
  for (const n of [1, 30, 150, 500]) {
    letters.type(n);
    run(letters, 6);
    const [dark, power] = told(letters);
    assert.ok(n < 40 ? letters.others < 0.8 && letters.others > DARK : near(letters.others, DARK) && near(dark, 1), `${n}: ${letters.others}`);
    assert.ok(letters.front > 20);
    assert.ok(power > last + 0.02 && power <= 1);
    last = power;
  }
  letters.send();
  run(letters, 9);
  assert.ok(letters.others > 0.99 && told(letters)[1] < 0.01 && letters.front < 0.5);
});
test("the page fits over the palm, its letters do not touch, and it stays in the middle however long it gets", () => {
  const seats = Array.from({ length: MOST }, (_, i) => seat(i));
  seats.forEach(([x, y], i) => seats.slice(i + 1, i + 90).forEach(([u, v]) => assert.ok(Math.hypot(x - u, y - v) > 0.8)));
  for (const n of [1, 40, 41, 176, MOST]) {
    const letters = new Letters();
    letters.type(n);
    run(letters, 7);
    const lift = told(letters)[3], all = seats.slice(0, n).map(([x, y]) => [CUP[0] + x, CUP[1] + y + lift]), ys = all.map((p) => p[1]);
    assert.ok(near((Math.max(...ys) + Math.min(...ys)) / 2, CUP[1], 0.05));
    /* the palm on the photo that the hand is traced on, as signal units */
    for (const [x, y] of all) assert.ok(x > -36 && x < 5 && y > -38 && y < 8, `${n}: ${x}, ${y}`);
  }
  assert.ok(ROW * DOWN > 0 && ACROSS * DOWN >= MOST);
});
test("letters come out of the field they were written in", () => {
  const letters = new Letters();
  letters.type(1, [300, 200]);
  told(letters);
  letters.step(1 / 60, false);
  const k = 180 - CUP[2];
  let [, , , , x, y, z] = told(letters);
  assert.ok(near(x, 7 + 0.3 * k, 0.01) && near(y, -4 - 0.2 * k, 0.01) && z === CUP[2]);
  letters.type(2, [100, 500]);
  told(letters);
  letters.step(1 / 60, false);
  const [, , , , x2] = told(letters);
  assert.ok(x2 < x && x2 > 7 + 0.1 * k, "it glides over to the next field");
  run(letters, 2);
  [, , , , x, y] = told(letters);
  assert.ok(near(x, 7 + 0.1 * k, 0.01) && near(y, -4 - 0.5 * k, 0.01));
});

/* ── the form ── */
test("the form has room for as many letters as there are lights, and hands on nothing but their number", () => {
  const form = readFileSync(code("../public/contact-form.tsx"), "utf8"), signal = form.slice(form.indexOf("if (isSignal) {\n") >= 0 ? form.indexOf("if (isSignal) {\n") : form.indexOf("if (isSignal) {\r\n"), form.indexOf("</form>"));
  const most = [...signal.matchAll(/maxLength=\{(\w+)\}/g)].map(([, n]) => (n === "MAX_CHARS" ? Number(/MAX_CHARS = (\d+)/.exec(form)[1]) : Number(n)));
  assert.equal(most.length, 3);
  assert.equal(most.reduce((a, b) => a + b), MOST);
  /* the one place where the letters are counted reads their number, and what is handed on is that */
  assert.match(form, /const lettersIn = \(form: HTMLFormElement\) => \[[^\]]*\]\.reduce\(\(n, field\) => n \+ [^;]*\.value\.length, 0\);/);
  assert.deepEqual([...form.matchAll(/onLetters\?\.\((.*?), \(e\.target/g)].map((m) => m[1]), ["lettersIn(e.currentTarget)"]);
  /* they are told to fly off only after the answer of the server was waited for */
  const sent = form.slice(form.indexOf("async function handleSubmit"), form.indexOf("if (isSignal) {", form.indexOf("finally")));
  assert.ok(sent.indexOf("onSuccess?.()") > sent.indexOf("await submitContactForm(formData)") && sent.indexOf("onSuccess?.()") < sent.indexOf("catch"));
  assert.equal(form.split("onSuccess?.()").length, 2);
});
