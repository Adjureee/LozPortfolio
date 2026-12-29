"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { bytesOf, dateOf, languageOf, type SourceFile } from "@/lib/evidence-rules";
import { REACH } from "./engine/rack";
import type { Stage } from "./engine/stage";
import type { Vec3 } from "./engine/cloud";
import { BUDGET } from "./bench";
import { letterAt, PAGE, RULER, under, type Bench } from "./scenes/bench";
import type { Box, Core, Spot } from "./scenes/core";
import type { Field } from "./scenes/history";
import type { Lockers } from "./scenes/lockers";
import { placeOf, SCREEN, warp } from "./engine/walk";
import type { Street } from "./scenes/street";
import type { Vault } from "./scenes/vault";

export type Overlay = { place: () => void };
type Named = { name: string; count: number | null };

/** The arrow keys turn a picture like a hand does. */
const turnWith = (stage: Stage) => (e: React.KeyboardEvent) => {
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
  if (!way) return;
  e.preventDefault();
  stage.grab();
  stage.drag(way[0] * 24, way[1] * 24, 0.5);
  stage.release();
};

/** The page on GitHub that proves a light. */
function proofOf(spot: Spot, home: string | null, files: SourceFile[]): string | null {
  const repo = spot.repo ?? home;
  if (!repo) return null;
  if (spot.commit) return `https://github.com/${repo}/commit/${spot.commit[0]}`;
  return `https://github.com/${repo}/blob/HEAD/${files[spot.file!][0].split("/").map(encodeURIComponent).join("/")}`;
}

/** How far along a line of sight a box is, or Infinity when the line misses it. */
function reach([from, to]: [Vec3, Vec3], [min, max]: Box, lift: number, grow: number): number {
  let near = 0, far = Infinity;
  for (let i = 0; i < 3; i++) {
    const up = i === 1 ? lift : 0, a = (min[i] + up - grow - from[i]) / to[i], b = (max[i] + up + grow - from[i]) / to[i];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}

/** Names, dates and the reading of the light under the pointer, laid over an opened project. */
export function CoreOverlay({ ref, stage, core, files, repo, layers, label, onApart }: {
  ref: Ref<Overlay>; stage: Stage; core: Core; files: SourceFile[]; repo: string | null; layers: Named[]; label: string; onApart?: (by: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null), names = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Spot | null>(null);
  /** Chosen by a tap or a key, so it stays when the pointer leaves. */
  const [held, setHeld] = useState(false);
  const drag = useRef({ id: -1, x: 0, y: 0, at: 0, moved: 0, turning: false, others: new Map<number, [number, number]>(), gap: 0 });

  const seat = useCallback((spot: Spot) => stage.project([spot.at[0], spot.at[1] + (spot.commit ? 0 : spot.layer * stage.look.open), spot.at[2]]), [stage]);

  const place = useCallback(() => {
    const shown = stage.look.p === 1 ? stage.look.settled : 0, { free } = stage, right = free.x + free.w;
    if (box.current) box.current.style.opacity = String(shown);
    core.names.forEach(({ at: [x, y, z], layer }, i) => {
      const el = names.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      /* the name stands at whichever corner is furthest to the right just now */
      const corners = [[x, z], [x, -z], [-x, z], [-x, -z]].map(([a, b]) => stage.project([a, y + layer * stage.look.open, b]));
      const [px, py] = corners.reduce((a, b) => (b[0] > a[0] ? b : a));
      el.style.transform = `translate(${Math.min(px + 12, right - el.offsetWidth - 6).toFixed(1)}px, ${py.toFixed(1)}px) translateY(-50%)`;
    });
    const middle = stage.project([0, -8, 0]);
    core.months.forEach(({ at }, i) => {
      const el = marks.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      const [px, py, depth] = stage.project(at);
      const half = el.offsetWidth / 2 + 6, x = Math.max(free.x + half, Math.min(px, right - half)), y = Math.min(py, free.y + free.h - el.offsetHeight);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
      /* on a dial the months behind the project fade */
      el.style.opacity = core.boards.length ? String(Math.max(0, Math.min(1, (middle[2] - depth) * 0.06 + 0.7))) : "1";
    });
    /* on a phone it stands at the top, out of the way of the model */
    if (tag.current && picked && stage.stacked) tag.current.style.transform = `translate(0, ${stage.free.y}px)`;
    else if (tag.current && picked) {
      const [px, py] = seat(picked), w = tag.current.offsetWidth, h = tag.current.offsetHeight;
      tag.current.style.transform = `translate(${Math.max(stage.free.x + 8, Math.min(px + 18, right - w - 8)).toFixed(1)}px, ${Math.max(stage.free.y + 4, py - h - 16).toFixed(1)}px)`;
    }
  }, [stage, core, picked, seat]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { stage.picked = picked?.id ?? -9; place(); return () => { stage.picked = -9; }; }, [stage, picked, place]);

  /** What is really under a point of the screen. A block behind a board cannot be hit; a commit on the dial is thin, so close is enough. */
  const find = (x: number, y: number, close: number): Spot | null => {
    const line = stage.ray(x, y), open = stage.look.open;
    let best: Spot | null = null, front = Infinity;
    for (const spot of core.spots) if (spot.box) {
      const t = reach(line, spot.box, spot.layer * open, close > 12 ? 0.8 : 0.25);
      if (t < front) { front = t; best = spot; }
    }
    for (const b of core.boards) if (reach(line, b.box, b.layer * open, 0) < front) { front = reach(line, b.box, b.layer * open, 0); best = null; }
    let least = close;
    for (const spot of core.spots) if (!spot.box) {
      const [px, py, depth] = seat(spot), d = Math.hypot(px - x, py - y);
      if (d < least && depth < front) { least = d; best = spot; }
    }
    return best;
  };

  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (g.others.has(e.pointerId)) g.others.set(e.pointerId, [e.clientX, e.clientY]);
    if (g.others.size === 2) { // two fingers apart pull the layers apart
      const [a, b] = [...g.others.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (g.gap) onApart?.((gap - g.gap) / 220);
      g.gap = gap;
      return;
    }
    if (g.id === e.pointerId) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      g.moved += Math.abs(dx) + Math.abs(dy);
      if (g.moved > 5) {
        /* a finger is captured from the start, so that cannot tell whether the turning has begun */
        if (!g.turning) { g.turning = true; e.currentTarget.setPointerCapture(e.pointerId); stage.grab(); }
        stage.drag(dx, dy, (e.timeStamp - g.at) / 1000);
      }
      Object.assign(g, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    } else if (e.pointerType === "mouse") {
      const spot = find(e.clientX, e.clientY, 11);
      if (spot || !held) { setPicked(spot); setHeld(false); }
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const g = drag.current;
    g.others.delete(e.pointerId);
    g.gap = 0;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    stage.release();
    if (e.type !== "pointerup" || g.moved > 5) return;
    const spot = find(e.clientX, e.clientY, e.pointerType === "mouse" ? 11 : 20);
    stage.ripple(e.clientX, e.clientY);
    setPicked(spot);
    setHeld(Boolean(spot));
    const proof = spot && e.pointerType === "mouse" && proofOf(spot, repo, files);
    if (proof) window.open(proof, "_blank", "noopener,noreferrer");
  };
  const onKey = (e: React.KeyboardEvent) => {
    const { spots } = core, now = picked ? spots.indexOf(picked) : -1;
    const go = (i: number) => { e.preventDefault(); setPicked(spots[(i + spots.length) % spots.length]); setHeld(true); };
    if (spots.length === 0) return;
    if (e.key === "ArrowRight") go(now + 1);
    else if (e.key === "ArrowLeft") go(now < 0 ? spots.length - 1 : now - 1);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      /* from folder to folder, and from the last folder to the commits */
      const part = (s: Spot) => (s.commit ? core.names.length : s.layer), parts = core.names.length + 1, by = e.key === "ArrowUp" ? 1 : -1;
      for (let k = 1, at = picked ? part(picked) : -1; k <= parts; k++) {
        const want = (((at + by * k) % parts) + parts) % parts, i = spots.findIndex((s) => part(s) === want);
        if (i >= 0) { go(i); break; }
      }
    } else if (e.key === "Enter" && picked) { const proof = proofOf(picked, repo, files); if (proof) window.open(proof, "_blank", "noopener,noreferrer"); }
    else if (e.key === "Escape" && picked) { e.stopPropagation(); setPicked(null); setHeld(false); }
  };

  const file = picked?.file !== undefined ? files[picked.file] : null, commit = picked?.commit, proof = picked && proofOf(picked, repo, files);
  const cut = file ? file[0].lastIndexOf("/") + 1 : 0;
  return (
    <>
      <div
        className="sg-touch" data-turns data-on={picked ? "" : undefined} tabIndex={0} role="group" aria-label={`${label} Arrow keys go from one to the next, Enter opens it on GitHub.`}
        onPointerDown={(e) => {
          drag.current.others.set(e.pointerId, [e.clientX, e.clientY]);
          if (e.button === 0) Object.assign(drag.current, { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0, turning: false });
        }}
        onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        onPointerLeave={(e) => { if (!held && !(e.relatedTarget instanceof Node && tag.current?.contains(e.relatedTarget))) setPicked(null); }}
      />
      <div ref={box} className="sg-labels" aria-hidden>
        <div ref={names}>{layers.map((l, i) => <span key={i}>{l.name}{l.count !== null && <b>{l.count}</b>}</span>)}</div>
        <div ref={marks} className="sg-months" data-pages={core.boards.length === 0 || undefined}>{core.months.map((m) => <span key={m.text}>{m.text}</span>)}</div>
      </div>
      <div ref={tag} className="sg-tag" hidden={!picked} data-held={held || undefined}>
        {file && <><p><span>{file[0].slice(0, cut)}</span><wbr />{file[0].slice(cut)}</p>{repo && <p className="sg-dim" data-more>{languageOf(file[0]) !== "Other" && `${languageOf(file[0])}, `}{bytesOf(file[1])}</p>}</>}
        {commit && <><p>{commit[2] ? "My commit" : "A commit by the team"}{picked?.repo && <span> in {picked.repo.slice(picked.repo.indexOf("/") + 1)}</span>}</p><p className="sg-dim" data-more>{commit[0]}, {dateOf(commit[1])}</p></>}
        {held && proof && <a href={proof} target="_blank" rel="noopener noreferrer">Open on GitHub</a>}
      </div>
      <p className="sg-only" role="status">{held && file ? `${file[0]}, ${bytesOf(file[1])}` : held && commit ? `${commit[2] ? "My commit" : "A commit by the team"}, ${dateOf(commit[1])}` : ""}</p>
    </>
  );
}

/** The counter of the opening. When the calendar is kept open, every light in it can be read too. */
export function FieldOverlay({ ref, stage, field, open }: { ref: Ref<Overlay>; stage: Stage; field: Field; open: boolean }) {
  const month = useRef<HTMLElement>(null), count = useRef<HTMLSpanElement>(null), inner = useRef<Overlay>(null);
  const place = useCallback(() => {
    inner.current?.place();
    const now = field.told(stage.look.p === 1 ? stage.look.replay : 0);
    if (month.current && month.current.textContent !== now.month) month.current.textContent = now.month;
    if (count.current) count.current.textContent = `${now.all} ${now.all === 1 ? "commit" : "commits"}, ${now.mine} by me`;
  }, [stage, field]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(place, [place]);
  return (
    <>
      {open && <CoreOverlay ref={inner} stage={stage} core={field} files={[]} repo={null} layers={[]} label="Every commit on its date." />}
      <p className="sg-told" aria-hidden><strong ref={month} /><span ref={count} /></p>
    </>
  );
}

/** Turning the rings of the vault by hand and picking a unit. The list beside it does the same for the keyboard. */
export function VaultOverlay({ ref, stage, vault, names, onTouch, onOpen }: {
  ref: Ref<Overlay>; stage: Stage; vault: Vault; names: { title: string; line: string | null }[]; onTouch: (unit: number | null) => void; onOpen: (unit: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), [over, setOver] = useState<number | null>(null);
  const hand = useRef({ id: -1, x: 0, at: 0, moved: 0, turning: false }), { rack } = vault;

  const place = useCallback(() => {
    const { free } = stage, right = free.x + free.w;
    if (box.current) box.current.style.opacity = String(stage.look.p === 1 ? stage.look.settled : 0);
    vault.rings.forEach(({ bottom, top }, i) => {
      const el = box.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      const [px, py] = stage.project([vault.rim + 3, (bottom + top) / 2, 0]);
      el.style.transform = `translate(${Math.min(px, right - el.offsetWidth - 4).toFixed(1)}px, ${py.toFixed(1)}px) translateY(-50%)`;
    });
    if (tag.current && over !== null) {
      const a = rack.angleOf(over), r = vault.boxes[over][1][2] + rack.out[over] * REACH, half = vault.boxes[over][1][0], y = vault.boxes[over][1][1];
      const [px, py] = stage.project([Math.sin(a) * r - Math.cos(a) * half, y, Math.cos(a) * r + Math.sin(a) * half]);
      tag.current.style.transform = `translate(${Math.max(free.x + 8, Math.min(px, right - tag.current.offsetWidth - 8)).toFixed(1)}px, ${Math.max(free.y + 4, py - tag.current.offsetHeight - 8).toFixed(1)}px)`;
    }
  }, [stage, vault, rack, over]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { rack.touch(over); onTouch(over); place(); return () => rack.touch(null); }, [rack, over, onTouch, place]);

  /** The unit and the ring under a point of the screen. */
  const find = (x: number, y: number): { unit: number | null; ring: number } => {
    const [from, to] = stage.ray(x, y), a = to[0] ** 2 + to[2] ** 2, b = from[0] * to[0] + from[2] * to[2], d = b * b - a * (from[0] ** 2 + from[2] ** 2 - vault.wall ** 2);
    let near = d < 0 ? Infinity : (-b - Math.sqrt(d)) / a, unit: number | null = null;
    const high = near < Infinity ? from[1] + to[1] * near : from[1] - to[1] * (b / a);
    vault.boxes.forEach((part, u) => {
      const t = rack.angleOf(u), s = Math.sin(t), c = Math.cos(t), local = ([px, py, pz]: Vec3): Vec3 => [px * c - pz * s, py, pz * c + px * s], eye = local(from);
      const hit = reach([[eye[0], eye[1], eye[2] - rack.out[u] * REACH], local(to)], part, 0, 0);
      if (hit < near) { near = hit; unit = u; }
    });
    const ring = unit !== null ? rack.layout.seats[unit].ring : vault.rings.reduce((best, r, i) => (Math.abs((r.bottom + r.top) / 2 - high) < Math.abs((vault.rings[best].bottom + vault.rings[best].top) / 2 - high) ? i : best), 0);
    return { unit, ring };
  };

  const move = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id === e.pointerId) {
      const dx = e.clientX - g.x;
      g.moved += Math.abs(dx);
      if (g.moved > 5) {
        if (!g.turning) { g.turning = true; e.currentTarget.setPointerCapture(e.pointerId); rack.grab(find(g.x, e.clientY).ring); setOver(null); }
        /* the rim stays under the finger */
        rack.drag(dx / Math.abs(stage.project([vault.rim, 0, 0])[0] - stage.project([0, 0, 0])[0]), (e.timeStamp - g.at) / 1000);
      }
      Object.assign(g, { x: e.clientX, at: e.timeStamp });
    } else if (e.pointerType === "mouse" && stage.look.p === 1) setOver(find(e.clientX, e.clientY).unit);
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    rack.release();
    if (e.type !== "pointerup" || g.moved > 5 || stage.look.p < 1) return;
    /* a unit moves when it is pointed at, so what is named is what opens */
    const unit = e.pointerType === "mouse" && over !== null ? over : find(e.clientX, e.clientY).unit;
    if (unit !== null) onOpen(unit);
    else stage.ripple(e.clientX, e.clientY);
  };

  return (
    <>
      <div
        className="sg-touch" data-turns data-on={over !== null ? "" : undefined} aria-hidden
        onPointerDown={(e) => { if (e.button === 0 && hand.current.id < 0 && rack.layout.rings.length) hand.current = { id: e.pointerId, x: e.clientX, at: e.timeStamp, moved: 0, turning: false }; }}
        onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setOver(null)}
      />
      <div ref={box} className="sg-labels sg-plates" aria-hidden>{vault.rings.map((r, i) => <span key={i}>{r.name}</span>)}</div>
      <div ref={tag} className="sg-tag" aria-hidden hidden={over === null}>
        {over !== null && <><p>{names[over].title}</p>{names[over].line && <p className="sg-dim">{names[over].line}</p>}</>}
      </div>
    </>
  );
}

/** Opening the lockers by hand, and looking at them from the side. For the keyboard the list beside them opens the doors. */
export function LockersOverlay({ ref, stage, lockers, over, onTouch, onOpen }: { ref: Ref<Overlay>; stage: Stage; lockers: Lockers; over: number | null; onTouch: (door: number | null) => void; onOpen: (door: number) => void }) {
  const hand = useRef({ id: -1, x: 0, y: 0, at: 0, moved: 0, turning: false }), { bank, boxes } = lockers;
  useImperativeHandle(ref, () => ({ place() {} }), []);

  /** The door under a point of the screen: the leaf wherever it has swung to, or the locker behind it. */
  const find = (x: number, y: number): number | null => {
    const line = stage.ray(x, y), [from, to] = line;
    let near = Infinity, door: number | null = null;
    boxes.forEach((box, i) => {
      const a = bank.swing[i], c = Math.cos(a), s = Math.sin(a), h = bank.hinges[i];
      const back = ([px, py, pz]: Vec3, off: number): Vec3 => [(px - off) * c + pz * s + off, py, pz * c - (px - off) * s];
      const hit = Math.min(reach(line, box, 0, 0), reach([back(from, h), back(to, 0)], box, 0, 0));
      if (hit < near) { near = hit; door = i; }
    });
    return door;
  };
  const move = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id === e.pointerId) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      g.moved += Math.abs(dx) + Math.abs(dy);
      if (g.moved > 5) {
        if (!g.turning) { g.turning = true; e.currentTarget.setPointerCapture(e.pointerId); stage.grab(); onTouch(null); }
        stage.drag(dx * 0.6, dy * 0.6, (e.timeStamp - g.at) / 1000);
      }
      Object.assign(g, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    } else if (e.pointerType === "mouse" && stage.look.p === 1) onTouch(find(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    stage.release();
    if (e.type !== "pointerup" || g.moved > 5 || stage.look.p < 1) return;
    const door = find(e.clientX, e.clientY);
    stage.ripple(e.clientX, e.clientY);
    if (door !== null) onOpen(door);
  };
  return (
    <div
      className="sg-touch" data-turns data-on={over !== null ? "" : undefined} tabIndex={0} role="group" aria-label="The lockers. The arrow keys turn them." onKeyDown={turnWith(stage)}
      onPointerDown={(e) => { if (e.button === 0 && hand.current.id < 0) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0, turning: false }; }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => onTouch(null)}
    />
  );
}

/** Turning a picture a little to each side. A press sends a ring through its lights. */
export function TurnOverlay({ stage, label, onPress, onOver }: { stage: Stage; label: string; onPress?: (x: number, y: number) => void; /** Where a mouse is, or null when it leaves. */ onOver?: (at: [x: number, y: number] | null) => void }) {
  const hand = useRef({ id: -1, x: 0, y: 0, t: 0, moved: 0 });
  const up = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    stage.release();
    if (e.type === "pointerup" && g.moved <= 6) { stage.ripple(e.clientX, e.clientY); onPress?.(e.clientX, e.clientY); }
  };
  return (
    <div
      className="sg-touch" data-turns data-on={onPress ? "" : undefined} tabIndex={0} role="group" aria-label={`${label} The arrow keys turn it.`} onKeyDown={turnWith(stage)}
      onPointerDown={(e) => { if (e.button === 0 && hand.current.id < 0) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0 }; }}
      onPointerMove={(e) => {
        const g = hand.current;
        if (g.id < 0 && e.pointerType === "mouse") onOver?.([e.clientX, e.clientY]);
        if (g.id !== e.pointerId) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (g.moved <= 6) { g.moved += Math.abs(dx) + Math.abs(dy); if (g.moved > 6) { e.currentTarget.setPointerCapture(e.pointerId); stage.grab(); } }
        else stage.drag(dx, dy, (e.timeStamp - g.t) / 1000);
        Object.assign(g, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      }}
      onPointerUp={up} onPointerCancel={up} onPointerLeave={() => onOver?.(null)}
      /* a press on a word goes on in its field, so that keeps the focus */
      onMouseDown={onPress && ((e) => e.preventDefault())}
    />
  );
}

/** A tool definition: a press on a letter goes on with the editing there. */
export function BenchOverlay({ ref, stage, bench, caret, onPick }: { ref: Ref<Overlay>; stage: Stage; bench: Bench; caret: [part: number, index: number] | null; onPick: (part: number, index: number) => void }) {
  const tokens = useRef<HTMLSpanElement>(null), [over, setOver] = useState<[number, number] | null>(null);
  const place = useCallback(() => {
    const [x, y] = stage.project([-PAGE.w / 2, RULER - 3.6, 0]);
    if (tokens.current) tokens.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }, [stage]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  /* the reader follows the mouse, then the caret, and waits at what was found */
  useEffect(() => { const at = over && letterAt(bench, stage.ray(...over)); bench.reader.used = Boolean(at ?? caret); bench.reader.goal = under(bench, ...(at ?? caret ?? bench.rest)); }, [bench, stage, over, caret]);
  return (
    <>
      <TurnOverlay stage={stage} label="The tool definition as a page of lights. The words that mcp-bench found are red and stand off the page." onOver={setOver} onPress={(x, y) => { const at = letterAt(bench, stage.ray(x, y)); if (at) onPick(...at); }} />
      <div className="sg-labels" aria-hidden><span ref={tokens}>About {bench.tokens} of {BUDGET} tokens</span></div>
    </>
  );
}

/** Walking down the street by hand, and the sharp photo on the board one stands at. The list beside it does the same for the keyboard. */
export function StreetOverlay({ ref, stage, street, photos, onAt, onPick }: {
  ref: Ref<Overlay>; stage: Stage; street: Street; photos: (string | null)[]; /** The board that one goes to or stands at, 0 for none. */ onAt: (at: number) => void; onPick: (board: number) => void;
}) {
  const { walk, boards } = street, img = useRef<HTMLImageElement>(null), told = useRef(-1), [over, setOver] = useState<number | null>(null), [seen, setSeen] = useState(-1);
  const hand = useRef({ id: -1, x: 0, y: 0, moved: 0 });
  /** A corner of a board, or any other point on it, in the scene. */
  const on = useCallback((board: number, u: number, v: number): Vec3 => { const { at, turn } = placeOf(board); return [at[0] + u * Math.cos(turn), at[1] + v, at[2] - u * Math.sin(turn)]; }, []);

  const place = useCallback(() => {
    const at = Math.round(walk.goal), here = stage.look.p === 1 ? walk.stop : -1, el = img.current;
    if (told.current !== at) onAt((told.current = at));
    if (here >= 0 && here !== seen) setSeen(here);
    if (!el || seen < 0) return;
    const { w, h } = boards[seen], corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => stage.project(on(seen, (a * w) / 2, (b * h) / 2)).slice(0, 2) as [number, number]);
    const wide = Math.round(Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1])), tall = Math.round((wide * h) / w);
    Object.assign(el.style, { width: `${wide}px`, height: `${tall}px`, transform: `matrix3d(${warp(wide, tall, corners).join()})`, opacity: here === seen ? "1" : "0" });
  }, [stage, walk, boards, seen, on, onAt]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { stage.picked = over === null ? -9 : SCREEN + over; }, [stage, over]);

  const find = (x: number, y: number): number | null => {
    const [from, to] = stage.ray(x, y);
    let near = Infinity, board: number | null = null;
    boards.forEach(({ w, h }, i) => {
      const { at, turn } = placeOf(i), c = Math.cos(turn), s = Math.sin(turn);
      const t = ((at[0] - from[0]) * s + (at[2] - from[2]) * c) / (to[0] * s + to[2] * c), p = from.map((v, k) => v + to[k] * t - at[k]);
      if (t > 8 && t < near && Math.abs(p[0] * c - p[2] * s) < w / 2 + 1.5 && p[1] < h / 2 + 1.5 && p[1] > -h / 2 - 6) { near = t; board = i; }
    });
    return board;
  };
  const move = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id === e.pointerId) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (g.moved <= 6) { g.moved += Math.abs(dx) + Math.abs(dy); if (g.moved > 6) { e.currentTarget.setPointerCapture(e.pointerId); setOver(null); } }
      /* like a page: a hand that moves up or left goes on */
      else walk.scroll(-(Math.abs(dy) > Math.abs(dx) ? dy : dx) / Math.min(300, stage.free.h * 0.6));
      Object.assign(g, { x: e.clientX, y: e.clientY });
    } else if (e.pointerType === "mouse" && stage.look.p === 1) setOver(find(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    if (e.type !== "pointerup" || g.moved > 6 || stage.look.p < 1) return;
    const board = find(e.clientX, e.clientY);
    stage.ripple(e.clientX, e.clientY);
    if (board !== null) onPick(board);
  };
  return (
    <div
      className="sg-touch" data-turns data-on={over !== null ? "" : undefined} aria-hidden
      onPointerDown={(e) => { if (e.button === 0 && hand.current.id < 0) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setOver(null)}
    >
      {/* the CMS file itself, as sharp as it is */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {seen >= 0 && photos[seen] && <img key={seen} ref={img} src={photos[seen]} alt="" draggable={false} className="sg-board" />}
    </div>
  );
}

/** The real photo over its dots: all of it, or a round lens under the pointer. */
export function PhotoOverlay({ ref, stage, src, alt, whole, portrait, onOpen, onHold }: {
  ref: Ref<Overlay>; stage: Stage; src: string; alt: string; whole: boolean; portrait?: boolean; onOpen?: () => void; onHold?: (on: boolean) => void;
}) {
  const img = useRef<HTMLImageElement>(null), lens = useRef({ x: 0, y: 0, r: 0, want: 0 });
  const place = useCallback(() => {
    const el = img.current, plane = stage.scene?.plane;
    if (!el || !plane) return;
    const [x0, y0] = stage.project([-plane[0] / 2, plane[1] / 2, 0]), [x1, y1] = stage.project([plane[0] / 2, -plane[1] / 2, 0]), l = lens.current;
    Object.assign(el.style, { left: `${x0.toFixed(2)}px`, top: `${y0.toFixed(2)}px`, width: `${(x1 - x0).toFixed(2)}px`, height: `${(y1 - y0).toFixed(2)}px` });
    const there = stage.look.p === 1;
    if (portrait) el.style.opacity = there ? String(Math.max(0, stage.look.flat * 1.4 - 0.4)) : "0";
    else {
      l.r += ((whole ? 2400 : there ? l.want : 0) - l.r) * (stage.still ? 1 : whole ? 0.09 : 0.2);
      const cx = whole && !l.want ? (x1 - x0) / 2 : l.x - x0, cy = whole && !l.want ? (y1 - y0) / 2 : l.y - y0;
      el.style.opacity = there && l.r > 1 ? "1" : "0";
      el.style.clipPath = `circle(${l.r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    }
  }, [stage, whole, portrait]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { stage.flat = whole; return () => { stage.flat = false; }; }, [stage, whole]);
  const move = (e: React.PointerEvent) => {
    const l = lens.current, r = img.current!.getBoundingClientRect(), in_ = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    if (!l.want) l.r = 0;
    Object.assign(l, { x: e.clientX, y: e.clientY, want: in_ ? Math.min(150, stage.free.w * 0.26) : 0 });
    if (!portrait) stage.flat = whole || in_;
  };
  const down = useRef<[number, number] | null>(null);
  return (
    <div
      className="sg-touch" data-photo={portrait ? "face" : ""} onContextMenu={(e) => onHold && e.preventDefault()}
      onPointerMove={move} onPointerLeave={() => { lens.current.want = 0; if (!whole) stage.flat = false; onHold?.(false); }}
      onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; move(e); if (e.button === 0) onHold?.(true); }}
      onPointerUp={(e) => { onHold?.(false); if (e.pointerType !== "mouse") lens.current.want = 0; if (down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) < 8) onOpen?.(); }}
      onPointerCancel={() => { lens.current.want = 0; onHold?.(false); }}
    >
      {/* the CMS file itself, so nothing resamples it before the screen does */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} draggable={false} className={portrait ? "sg-face" : undefined} />
    </div>
  );
}
