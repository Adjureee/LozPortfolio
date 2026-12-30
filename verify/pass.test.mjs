// node --test verify/pass.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

/* the page is built without file endings in its imports, and with @ for src */
const base = process.env.SIGNAL ?? "../src/components/signal/", code = (file) => new URL(base + file, import.meta.url), src = new URL("../src/", import.meta.url).href;
registerHooks({ resolve: (what, from, next) => { const to = what.startsWith("@/") ? src + what.slice(2) : what; try { return next(to, from); } catch (error) { if (to === what && !what.startsWith(".")) throw error; return next(`${to}.ts`, from); } } });
const { LINKS, MOST, Pass, ROWS, slots, WIDE } = await import(code("engine/pass.ts"));

const CARDS = { large: [{ w: 26, h: 41.5, clasp: 5.4, pivot: 22 }, [78, 100]], small: [{ w: 26, h: 34, clasp: 4.6, pivot: 18 }, [78, 66]] };
/** The free part of real windows: the owner's, a laptop, a phone, a small phone, a phone on its side, a tablet. */
const WINDOWS = { wide: ["large", 1916, 867, { x: 672, y: 76, w: 1216, h: 745 }], desktop: ["large", 1440, 900, { x: 545, y: 76, w: 879, h: 778 }], phone: ["small", 390, 844, { x: 0, y: 56, w: 390, h: 331 }], little: ["small", 320, 568, { x: 0, y: 56, w: 320, h: 165 }], side: ["small", 844, 390, { x: 400, y: 56, w: 428, h: 330 }], tablet: ["small", 768, 1024, { x: 0, y: 56, w: 768, h: 417 }] };
const eyeOf = ([, width, height, free], pointer = { x: 0, y: 0, over: false }) => ({ cam: {}, free, width, height, pointer, look: { open: 0 } });

const made = (window, count = 15) => {
  const [size] = window, [shape, need] = CARDS[size], pass = new Pass(shape, need, count), spin = new Float32Array(12), units = new Float32Array(128);
  let eye = eyeOf(window);
  const show = () => pass.write(spin, units, eye);
  const run = (seconds, { fps = 60, still = false, each } = {}) => { for (let t = 0; t < seconds; t += 1 / fps) { pass.step(1 / fps, still); show(); each?.(); } };
  show();
  const { free } = eye, one = Math.min(free.h / need[1], free.w / need[0]);
  return { pass, shape, units, run, show, one, room: [free.w / 2 / one, free.h / 2 / one], set: (next) => { eye = next; show(); } };
};
const end = (pass) => pass.chain.at(-1), apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The longest link, as a part of what all of them measure at rest. */
const longest = (pass) => { const c = pass.chain; return Math.max(...c.slice(1).map((p, i) => apart(p, c[i]))) / ((c[0][1] - pass.card.pivot) / LINKS); };
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

test("the card falls into the picture, and comes to rest straight under its strap", () => {
  for (const [name, window] of Object.entries(WINDOWS)) {
    const { pass, shape, run, room } = made(window);
    assert.ok(apart(end(pass), [0, shape.pivot]) < 1e-6, `${name}: it hangs right from the start`);
    pass.drop();
    const [, , , z] = pass.place([0, 0, 0]).concat(0);
    run(0.3);
    assert.ok(end(pass)[1] - shape.clasp - shape.h > room[1], `${name}: it waits above the window`);
    assert.equal(z, 0);
    let lowest = 99;
    run(14, { each: () => { lowest = Math.min(lowest, end(pass)[1]); } });
    assert.ok(lowest < shape.pivot - 3, `${name}: the strap gives way when it catches the card`);
    assert.ok(lowest - shape.clasp - shape.h > -room[1] - 8, `${name}: but the card does not fall out of the picture (${lowest.toFixed(1)})`);
    assert.ok(pass.calm, `${name}: it is calm`);
    assert.ok(apart(end(pass), [0, shape.pivot]) < 0.1, `${name}: it hangs at ${end(pass)}`);
    const [x, y] = pass.place([0, -10, 0]);
    assert.ok(Math.abs(x) < 0.1 && Math.abs(y - shape.pivot + 10) < 0.1, `${name}: and it is straight`);
  }
});

test("it waits for its photo, but not for ever", () => {
  const { pass, shape, run } = made(WINDOWS.desktop);
  pass.drop();
  pass.ready = false;
  run(2);
  const high = end(pass)[1];
  assert.ok(high > shape.pivot + 40);
  pass.ready = true;
  run(1);
  assert.ok(end(pass)[1] < high - 40, "it falls as soon as the photo is there");
  const slow = made(WINDOWS.desktop);
  slow.pass.drop();
  slow.pass.ready = false;
  run(0.1);
  slow.run(4);
  assert.ok(end(slow.pass)[1] < shape.pivot + 20, "a photo that never comes does not keep it away");
});

test("the strap never tears or flies apart, however wildly it is pulled and however slow the frames are", () => {
  for (const window of [WINDOWS.desktop, WINDOWS.phone]) for (let n = 0; n < 12; n++) {
    const { pass, shape, run, room } = made(window), fps = [144, 60, 20][n % 3];
    let most = 0, wide = 0;
    const each = () => {
      most = Math.max(most, longest(pass));
      for (const [x, y] of [...pass.chain, pass.middle()]) { assert.ok(Number.isFinite(x) && Number.isFinite(y)); wide = Math.max(wide, Math.abs(x) / room[1], Math.abs(y) / room[1]); }
      const [a, b] = [pass.place([0, 0, 0]), pass.place([shape.w / 2, -shape.clasp - shape.h, 0])], long = Math.hypot(...a.map((v, i) => v - b[i]));
      assert.ok(Math.abs(long - Math.hypot(shape.w / 2, shape.clasp + shape.h)) < 1e-6, "the card keeps its size");
    };
    for (let k = 0; k < 6; k++) {
      pass.take([(rnd() - 0.5) * shape.w, shape.pivot - rnd() * shape.h]);
      for (let m = 0; m < 12; m++) { pass.pull((rnd() - 0.5) * 900, (rnd() - 0.6) * 900); run(0.05, { fps, each }); }
      pass.let();
      run(0.4 * rnd(), { fps, each });
    }
    assert.ok(most < 3.5, `a link was ${most.toFixed(2)} times as long as at rest`);
    assert.ok(wide < 4, `something flew ${wide.toFixed(1)} times as far as the picture is high`);
    run(20, { fps });
    assert.ok(pass.calm && apart(end(pass), [0, shape.pivot]) < 0.1, `and in the end it hangs still (${fps} frames a second)`);
  }
});

test("the strap gives way less and less, and only a long pull counts", () => {
  for (const window of Object.values(WINDOWS)) {
    const { pass, shape, run } = made(window), hold = [0, shape.pivot - 25];
    let last = -1;
    for (const by of [2, 6, 9, 14, 20, 40, 80, 400]) {
      pass.take(hold);
      assert.ok(pass.held);
      pass.pull(0, -by);
      run(1.5);
      assert.ok(pass.stretch > last, "further is further");
      assert.ok(pass.stretch < Math.min(by, 17) + 0.5, `${by}: it is stretched by ${pass.stretch}`);
      last = pass.stretch;
      const far = pass.far;
      assert.equal(pass.let(), far, "letting go tells the same as the hint did");
      assert.equal(far, by >= 14, `a pull of ${by}`);
      assert.ok(!pass.held && pass.let() === false, "and only once");
      run(8);
    }
    for (const [dx, dy] of [[0, 60], [0, 0], [6, -4]]) { pass.take(hold); pass.pull(dx, dy); run(1); assert.equal(pass.let(), false, `a pull of ${dx}, ${dy} throws nothing out`); run(8); }
  }
});

test("a pull bounces once or twice and dies out in seconds, straight under the strap", () => {
  for (const window of [WINDOWS.desktop, WINDOWS.phone]) {
    const { pass, shape, run } = made(window);
    pass.take([0, shape.pivot - 25]);
    pass.pull(0, -20);
    run(1.2);
    const low = shape.pivot - end(pass)[1];
    assert.ok(low > 10 && low < 14, `pulled down by ${low}`);
    pass.let();
    const way = [];
    run(1, { each: () => way.push(end(pass)[1] - shape.pivot) });
    const up = Math.max(...way), again = Math.max(...way.slice(way.indexOf(up)).filter((v, i, all) => i > 0 && v > all[i - 1]));
    assert.ok(up > 6 && up < 12, `it springs up by ${up}`);
    assert.ok(again < up, "every bounce is smaller");
    run(1.5);
    let late = 0;
    run(1, { each: () => { late = Math.max(late, apart(end(pass), [0, shape.pivot])); } });
    assert.ok(late < 1.2, `after three seconds it still moves by ${late}`);
    run(5);
    assert.ok(pass.calm, "and then it is still");
    pass.take([shape.w * 0.4, shape.pivot - 25]);
    pass.pull(0, -20);
    run(1);
    const [x0, , z0] = pass.place([-shape.w / 2, -20, 0]), [x1, , z1] = pass.place([shape.w / 2, -20, 0]);
    assert.ok(z0 > z1 && x1 > x0, "held at its right edge, that edge turns away");
    pass.let();
    run(12);
    const flat = [pass.place([-shape.w / 2, -20, 0])[2], pass.place([shape.w / 2, -20, 0])[2]];
    assert.ok(Math.max(...flat.map(Math.abs)) < 1.2, `and it faces the visitor again (${flat})`);
  }
});

test("the hand holds the card where it took hold of it", () => {
  const { pass, shape, run } = made(WINDOWS.desktop);
  for (const t of [0.2, 0.5, 0.9]) {
    const y = shape.pivot - shape.clasp - shape.h * t;
    pass.take([4, y]);
    pass.pull(5, -5);
    run(1.5);
    const [x, at] = pass.place([0, y - shape.pivot, 0]);
    assert.ok(Math.hypot(x - 5, at - (y - 5)) < 1.6, `taken at ${t}: ${x.toFixed(2)}, ${(at - y).toFixed(2)}`);
    pass.let();
    run(9);
    /* upwards the strap goes loose and holds nothing back */
    pass.take([0, y]);
    pass.pull(4, 9);
    run(1.5);
    const p = pass.place([0, y - shape.pivot, 0]);
    assert.ok(Math.hypot(p[0] - 4, p[1] - (y + 9)) < 1.6, `lifted at ${t}: ${p}`);
    assert.ok(!pass.far);
    pass.let();
    run(12);
  }
});

test("every logo flies to a place of its own, beside the card and inside the picture, and stays there", () => {
  for (const [name, window] of Object.entries(WINDOWS)) for (const count of [1, 2, 3, 7, 8, 12, 15, 16, 21]) {
    const { pass, shape, run, room, units } = made(window, count), all = Math.min(MOST, count);
    assert.equal(pass.logos.length, all);
    run(0.5);
    assert.ok(pass.logos.every((l) => l.light === 0), "nothing is there before it is thrown");
    pass.throw(true);
    let up = 0;
    run(0.5, { each: () => { up = Math.max(up, ...pass.logos.filter((l) => l.light > 0.1).map((l) => l.y)); } });
    run(9);
    const { at, size } = slots(all, room, shape), half = (WIDE / 2) * size;
    assert.ok(size > (name === "little" ? 0.45 : 0.8), `${name}, ${count}: the logos are ${size.toFixed(2)} of their size`);
    pass.logos.forEach((l, i) => {
      assert.ok(Math.hypot(l.x - at[i][0], l.y - at[i][1]) < 1, `${name}: logo ${i} of ${count} is not in its place`);
      assert.ok(l.light > 0.98 && Math.abs(l.size - 1) < 0.02);
      const [x, y] = at[i];
      assert.ok(Math.abs(x) - half > shape.w / 2 + 0.5, `${name}: logo ${i} of ${count} covers the card`);
      assert.ok(Math.abs(x) + half <= room[0] + 0.01 && Math.abs(y) + half <= room[1] + 0.01, `${name}: logo ${i} of ${count} sticks out`);
      for (let k = 0; k < i; k++) assert.ok(Math.max(Math.abs(x - at[k][0]), Math.abs(y - at[k][1])) > 2 * half + 0.4, `${name}: logos ${i} and ${k} of ${count} touch`);
      const told = units.slice((ROWS.logo + i) * 4, (ROWS.logo + i) * 4 + 4);
      assert.ok(Math.abs(told[0] - l.x) < 1e-3 && Math.abs(told[1] - l.y) < 1e-3 && Math.abs(told[2] - l.size * size) < 1e-3 && told[3] > 0.98, "and the picture is told so");
    });
    assert.ok(units.slice((ROWS.logo + all) * 4, ROWS.strap * 4).every((v) => v === 0), "no logo that is not there");
    pass.throw(false);
    run(3);
    assert.ok(pass.logos.every((l) => l.light === 0), `${name}: all of them fall out of the picture`);
  }
});

test("a passing pointer pushes the card, but not while the logos are out", () => {
  const { pass, run } = made(WINDOWS.desktop), swing = () => { let far = 0; for (let i = 0; i < 6; i++) pass.brush(9); run(1, { each: () => { far = Math.max(far, Math.abs(pass.place([0, -46, 0])[0])); } }); return far; };
  run(1);
  assert.ok(swing() > 3, "it swings");
  run(12);
  pass.throw(true);
  run(9);
  assert.ok(swing() < 0.2, "it hangs still beside the names");
});

test("pointing at a logo dims the others, and throwing without a hand moves the card too", () => {
  const { pass, shape, run } = made(WINDOWS.desktop);
  run(1);
  pass.throw(true);
  let lowest = 99;
  run(0.6, { each: () => { lowest = Math.min(lowest, end(pass)[1]); } });
  assert.ok(lowest < shape.pivot - 2, "the card jerks as if someone had pulled it");
  run(3);
  pass.touch(4);
  run(2);
  assert.ok(pass.logos[4].light > 0.98 && pass.logos[4].size > 1.1);
  assert.ok(pass.logos.every((l, i) => i === 4 || l.light < 0.6));
  pass.touch(null);
  run(2);
  assert.ok(pass.logos.every((l) => l.light > 0.98));
});

test("with less motion everything is simply where it belongs", () => {
  const { pass, shape, run, room } = made(WINDOWS.desktop), { at } = slots(15, room, shape);
  pass.drop();
  run(0.02, { still: true });
  assert.deepEqual(end(pass).map((v) => Math.round(v * 1e6) / 1e6), [0, shape.pivot]);
  pass.throw(true);
  run(0.02, { still: true });
  pass.logos.forEach((l, i) => assert.deepEqual([l.x, l.y, l.light, l.size], [...at[i], 1, 1]));
  pass.take([0, shape.pivot - 20]);
  pass.pull(0, -40);
  run(0.02, { still: true });
  assert.ok(pass.far, "it can still be pulled by hand");
  assert.ok(pass.let());
  run(0.02, { still: true });
  assert.ok(apart(end(pass), [0, shape.pivot]) < 1e-9, "and is back at once");
});

test("another window size keeps the strap whole and brings the card back to its place", () => {
  const { pass, shape, run, set } = made(WINDOWS.desktop);
  run(1);
  for (const free of [{ x: 545, y: 76, w: 700, h: 500 }, { x: 0, y: 20, w: 1400, h: 1300 }, { x: 545, y: 76, w: 879, h: 778 }]) {
    set({ ...eyeOf(WINDOWS.desktop), free });
    run(0.2, { each: () => assert.ok(longest(pass) < 2.6) });
    run(12);
    assert.ok(pass.calm && apart(end(pass), [0, shape.pivot]) < 0.1);
  }
});

test("what is pointed at is the card, its strap, or nothing", () => {
  const { pass, shape } = made(WINDOWS.desktop), { pivot, clasp, h, w } = shape;
  assert.equal(pass.on([0, pivot - clasp - h / 2]), "card");
  assert.equal(pass.on([w / 2 - 0.5, pivot - clasp - h + 0.5]), "card");
  assert.equal(pass.on([w / 2 + 3, pivot - clasp - h / 2]), null);
  assert.equal(pass.on([0, pivot - clasp - h - 3]), null);
  assert.equal(pass.on([1, pivot + 15]), "strap");
  assert.equal(pass.on([9, pivot + 15]), null);
});
