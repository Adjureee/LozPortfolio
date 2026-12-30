"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { bytesOf, dateOf, languageOf, tallyLine, type SourceFile, type Tally } from "@/lib/evidence-rules";
import { DOORS, ENOUGH, READ, WIDEST } from "./engine/bank";
import { WIDE } from "./engine/pass";
import { HALF, REACH } from "./engine/rack";
import type { Stage } from "./engine/stage";
import { clamp, type Vec3 } from "./engine/cloud";
import { BUDGET } from "./bench";
import { letterAt, PAGE, RULER, under, type Bench } from "./scenes/bench";
import type { Box, Core, Spot } from "./scenes/core";
import type { Field } from "./scenes/history";
import { PASS_BOX, PASS_PHOTO, type Lockers } from "./scenes/lockers";
import type { Card } from "./scenes/pass";
import { small, sourceOf, type Tech } from "./model";
import { Path } from "./panels";
import { BOARD, placeOf, SCREEN, warp, STAND } from "./engine/walk";
import type { Street } from "./scenes/street";
import type { Vault } from "./scenes/vault";

export type Overlay = { place: () => void };
type Named = { name: string; count: number | null };

/** The arrow keys turn a picture like a hand does. */
const wayOf = (e: React.KeyboardEvent) => ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number] | undefined>)[e.key];
const turnWith = (stage: Stage) => (e: React.KeyboardEvent) => {
  const way = wayOf(e);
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
  return sourceOf(repo, files[spot.file!][0]);
}

/** How far along a line of sight a box is, or Infinity when the line misses it. */
function reach([from, to]: [Vec3, Vec3], [min, max]: Box, grow = 0): number {
  let near = 0, far = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = (min[i] - grow - from[i]) / to[i], b = (max[i] + grow - from[i]) / to[i];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}

/** Lays a picture over four corners in the scene: top left, top right, bottom right, bottom left. Tells how much of it is turned to the viewer, 1 for all of it and less than 0 for its back. */
function lay(el: HTMLElement, stage: Stage, corners: Vec3[], shape: number): number {
  const c = corners.map((p) => stage.project(p).slice(0, 2) as [number, number]), long = (i: number) => Math.hypot(c[(i + 1) % 4][0] - c[i][0], c[(i + 1) % 4][1] - c[i][1]);
  /* in steps, so that a picture that comes closer is not scaled anew in every frame */
  const tall = Math.max(8, Math.ceil(Math.max(long(1), long(3)) / 24) * 24), wide = Math.round(tall * shape);
  Object.assign(el.style, { width: `${wide}px`, height: `${tall}px`, transform: `matrix3d(${warp(wide, tall, c).join()})` });
  const area = c.reduce((sum, [x, y], i) => sum + x * c[(i + 1) % 4][1] - c[(i + 1) % 4][0] * y, 0) / 2, high = (long(1) + long(3)) / 2;
  return area / (high * high * shape);
}

/** The boards of a project as they are taken in the hand: which one is lifted out, and up to which step of the ring the commits are shown. */
export type Hold = { lifted: number | null; onLift: (layer: number | null) => void; when: number | null; onWhen: (step: number | null) => void; tallies: Tally[]; whose: boolean };
/** A block has to be this wide on the screen, with the gap beside it, for its name to fit under it. */
const LEGIBLE = 84;
/** How close to the ring a mouse and a finger take hold of it, in points on the screen. */
const GRIP = { mouse: 30, touch: 38 };

/** Names, dates and the reading of the light under the pointer, laid over an opened project. Without `hold` nothing can be taken out. */
export function CoreOverlay({ ref, stage, core, files, repo, layers, label, hold, onApart }: {
  ref: Ref<Overlay>; stage: Stage; core: Core; files: SourceFile[]; repo: string | null; layers: Named[]; label: string; hold?: Hold; onApart?: (by: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null), names = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null), needle = useRef<HTMLElement>(null);
  const { lifts, dial, pitch = 0 } = core, lifted = hold?.lifted ?? null, when = hold?.when ?? null;
  const shelf = useMemo(() => (lifted === null ? [] : core.spots.filter((s) => s.box && s.layer === lifted)), [core, lifted]);
  const [picked, setPicked] = useState<Spot | null>(null);
  /** The folder under a mouse, or the ring. */
  const [over, setOver] = useState<number | "ring" | null>(null);
  /** Chosen by a tap or a key, so it stays when the pointer leaves. */
  const [held, setHeld] = useState(false);
  const drag = useRef({ id: -1, x: 0, y: 0, at: 0, moved: 0, turning: false, dial: false, others: new Map<number, [number, number]>(), gap: 0 });

  const seat = useCallback((spot: Spot) => stage.project(spot.box && lifts ? lifts.place(spot.layer, spot.at) : spot.at), [stage, lifts]);
  /** Where a step of the ring is, this far above it. */
  const step = useCallback((i: number, up: number) => { const { r, y, start, one } = dial!, t = start + (i + 0.5) * one; return stage.project([Math.sin(t) * r, y + up, Math.cos(t) * r]); }, [stage, dial]);

  const place = useCallback(() => {
    const shown = stage.look.p === 1 ? stage.look.settled : 0, { free } = stage, right = free.x + free.w, out = lifts && lifted !== null ? lifts.up[lifted] : 0;
    if (box.current) box.current.style.opacity = String(shown);
    core.names.forEach(({ at: [x, y, z], layer }, i) => {
      const el = names.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      const at = (a: number, b: number) => stage.project(lifts ? lifts.place(layer, [a, y, b]) : [a, y, b]);
      el.style.opacity = lifted === null ? (when === null ? "1" : "0.35") : layer === lifted ? "1" : "0";
      el.style.pointerEvents = lifted === null && shown > 0.5 ? "auto" : "";
      /* the name of the one in front is its heading */
      if (layer === lifted && out > 0.45) {
        const [px, py] = at(-x, -z), up = [...shelf].reduce((least, s) => Math.min(least, seat(s)[1]), py);
        el.style.transform = `translate(${Math.max(px, free.x + 8).toFixed(1)}px, ${Math.max(free.y + 4, up - el.offsetHeight - 16).toFixed(1)}px)`;
        return;
      }
      /* the others stand at whichever corner is furthest to the right just now */
      const [px, py] = [at(x, z), at(x, -z), at(-x, z), at(-x, -z)].reduce((a, b) => (b[0] > a[0] ? b : a));
      el.style.transform = `translate(${Math.min(px + 12, right - el.offsetWidth - 6).toFixed(1)}px, ${py.toFixed(1)}px) translateY(-50%)`;
    });
    /* under each file of the folder in front stands its name, where there is room for that */
    if (under.current && lifts) {
      const first = shelf[0], from = first && seat(first), to = first && stage.project(lifts.place(first.layer, [first.at[0] + pitch, first.at[1], first.at[2]])), wide = first ? Math.hypot(to[0] - from[0], to[1] - from[1]) : 0;
      under.current.style.opacity = wide >= LEGIBLE && out > 0.9 ? "1" : "0";
      if (wide >= LEGIBLE && out > 0.5) shelf.forEach(({ layer, box: b }, i) => {
        const el = under.current!.children[i] as HTMLElement | undefined, [min, max] = b!;
        if (!el) return;
        const [px, py] = stage.project(lifts.place(layer, [(min[0] + max[0]) / 2, min[1], max[2] + 0.25]));
        el.style.maxWidth = `${Math.floor(wide - 5)}px`;
        el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translateX(-50%)`;
      });
    }
    const middle = stage.project([0, -8, 0]);
    core.months.forEach(({ at }, i) => {
      const el = marks.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      const [px, py, depth] = stage.project(at);
      const half = el.offsetWidth / 2 + 6, x = Math.max(free.x + half, Math.min(px, right - half)), y = Math.min(py, free.y + free.h - el.offsetHeight);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
      /* on a dial the months behind the project fade, as far as they can still be read */
      el.style.opacity = core.boards.length ? String(Math.max(0.65, Math.min(1, (middle[2] - depth) * 0.06 + 0.7)) * (1 - out)) : "1";
    });
    const mark = needle.current, foot = when !== null && mark ? step(when, -2) : null, tip = foot && step(when!, 26);
    if (mark && foot && tip) Object.assign(mark.style, { opacity: foot[2] > middle[2] ? "0.45" : "1", height: `${(foot[1] - tip[1]).toFixed(1)}px`, transform: `translate(${tip[0].toFixed(1)}px, ${tip[1].toFixed(1)}px)` });
    /* on a phone it stands at the top, out of the way of the model */
    if (tag.current && (picked || tip) && stage.stacked) tag.current.style.transform = `translate(0, ${stage.free.y}px)`;
    else if (tag.current && (picked || tip)) {
      const [px, py] = picked ? seat(picked) : tip!, w = tag.current.offsetWidth, h = tag.current.offsetHeight;
      tag.current.style.transform = `translate(${Math.max(stage.free.x + 8, Math.min(px + 18, right - w - 8)).toFixed(1)}px, ${Math.max(stage.free.y + 4, py - h - 16).toFixed(1)}px)`;
    }
  }, [stage, core, picked, seat, step, lifts, lifted, shelf, pitch, when]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { stage.picked = picked?.id ?? -9; place(); return () => { stage.picked = -9; }; }, [stage, picked, place]);

  /** What is really under a point of the screen: a light, and the folder it is in. A block behind a board cannot be hit; a commit on the dial is thin, so close is enough. */
  const find = (x: number, y: number, close: number): { spot: Spot | null; layer: number | null } => {
    const line = stage.ray(x, y), lines = core.boards.map((b) => lifts?.local(b.layer, line) ?? line);
    let best: Spot | null = null, layer: number | null = null, front = Infinity;
    for (const spot of core.spots) if (spot.box) {
      const t = reach(lines[spot.layer] ?? line, spot.box, close > 12 ? 0.8 : 0.25);
      if (t < front) { front = t; best = spot; }
    }
    if (best && hold) layer = best.layer;
    core.boards.forEach((b) => { const t = reach(lines[b.layer], b.box); if (t < front) { front = t; best = null; layer = b.layer; } });
    let least = close;
    if (lifted === null) for (const spot of core.spots) if (!spot.box) {
      const [px, py, depth] = seat(spot), d = Math.hypot(px - x, py - y);
      if (d < least && depth < front) { least = d; best = spot; layer = null; }
    }
    return { spot: best, layer };
  };
  /** The step of the ring that is nearest on the screen, no further away than this. */
  const stepAt = (x: number, y: number, within: number): number | null => {
    let best: number | null = null;
    if (hold && dial && hold.tallies.length > 1) for (let i = 0; i < dial.steps; i++) { const [px, py] = step(i, 0), d = Math.hypot(px - x, py - y); if (d < within) { within = d; best = i; } }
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
        if (!g.turning) { g.turning = true; e.currentTarget.setPointerCapture(e.pointerId); stage.grab(); if (g.dial) { setPicked(null); setHeld(false); } }
        /* a hand on the ring goes through the dates. Where the ring ends it does not jump to the other end */
        if (g.dial) { const to = stepAt(e.clientX, e.clientY, Infinity); if (to !== null && (when === null || Math.abs(to - when) < Math.max(3, hold!.tallies.length * 0.7))) hold!.onWhen(to); }
        else stage.drag(dx, dy, (e.timeStamp - g.at) / 1000);
      }
      Object.assign(g, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    } else if (e.pointerType === "mouse") {
      const { spot, layer } = find(e.clientX, e.clientY, 11), here = lifted !== null && layer !== lifted ? null : spot;
      setOver(layer ?? (lifted === null && stepAt(e.clientX, e.clientY, GRIP.mouse) !== null ? "ring" : null));
      if (here || !held) { setPicked(here); setHeld(false); }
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
    const { spot, layer } = find(e.clientX, e.clientY, e.pointerType === "mouse" ? 11 : 20);
    stage.ripple(e.clientX, e.clientY);
    /* a folder is lifted out first, then its files can be opened. Beside it, it goes back */
    if (hold && layer !== lifted) { hold.onLift(layer); setPicked(null); setHeld(false); return; }
    if (hold && !spot && when !== null) hold.onWhen(null);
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
        className="sg-touch" data-turns data-on={picked || over !== null ? "" : undefined} data-ring={over === "ring" && !picked ? "" : undefined} tabIndex={0} role="group" aria-label={`${label} Arrow keys go from one to the next, Enter opens it on GitHub.`}
        onPointerDown={(e) => {
          drag.current.others.set(e.pointerId, [e.clientX, e.clientY]);
          if (e.button !== 0) return;
          const how = e.pointerType === "mouse" ? "mouse" : "touch", { spot, layer } = find(e.clientX, e.clientY, how === "mouse" ? 11 : 20);
          Object.assign(drag.current, { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0, turning: false, dial: lifted === null && layer === null && (Boolean(spot?.commit) || stepAt(e.clientX, e.clientY, GRIP[how]) !== null) });
        }}
        onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        onPointerLeave={(e) => { setOver(null); if (!held && !(e.relatedTarget instanceof Node && tag.current?.contains(e.relatedTarget))) setPicked(null); }}
      />
      <div ref={box} className="sg-labels" aria-hidden>
        <div ref={names} className="sg-tabs-of">{layers.map((l, i) => <span key={i} data-on={i === over || i === lifted ? "" : undefined} onClick={hold && (() => hold.onLift(i === lifted ? null : i))}>{l.name}{l.count !== null && <b>{l.count}</b>}</span>)}</div>
        <div ref={under} className="sg-under">{shelf.map((s) => <span key={s.id} data-on={s === picked ? "" : undefined}><Path text={files[s.file!][0].slice(files[s.file!][0].lastIndexOf("/") + 1)} /></span>)}</div>
        {hold && <i ref={needle} className="sg-needle" hidden={when === null} />}
        <div ref={marks} className="sg-months" data-pages={core.boards.length === 0 || undefined}>{core.months.map((m) => <span key={m.text}>{m.text}</span>)}</div>
      </div>
      <div ref={tag} className="sg-tag" hidden={!picked && when === null} data-held={held || undefined}>
        {!picked && hold && when !== null && <><p>By {dateOf(hold.tallies[when].day)}</p><p className="sg-dim">{tallyLine(hold.tallies[when], hold.whose)}</p></>}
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

/** Turning the rings of the vault by hand and drawing a unit out of it. The list beside it does the same for the keyboard. While `busy` a unit is on its way out and nothing can be taken hold of. */
export function VaultOverlay({ ref, stage, vault, names, covers, busy, onTouch, onOpen }: {
  ref: Ref<Overlay>; stage: Stage; vault: Vault; names: { title: string; line: string | null }[]; covers: (string | null)[]; busy: boolean; onTouch: (unit: number | null) => void; onOpen: (unit: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), sheets = useRef<HTMLDivElement>(null), [over, setOver] = useState<number | null>(null);
  /** The units that have been out, so their picture is there, and whether the one in the hand would open. */
  const [seen, setSeen] = useState<number[]>([]), [far, setFar] = useState<boolean | null>(null);
  const hand = useRef({ id: -1, x: 0, y: 0, at: 0, on: { unit: null as number | null, ring: 0 }, way: "" as "" | "ring" | "unit" }), { rack } = vault;

  const place = useCallback(() => {
    const { free } = stage, right = free.x + free.w, settled = stage.look.p === 1;
    if (box.current) box.current.style.opacity = String(settled && !busy && !stage.lead ? stage.look.settled : 0);
    /* a unit that comes out shows its picture as sharp as the file is */
    const more = rack.out.findIndex((v, u) => v > 0.03 && covers[u] && vault.cover(u) && !seen.includes(u));
    if (more >= 0) setSeen((old) => (old.includes(more) ? old : [...old, more]));
    seen.forEach((u, i) => {
      const el = sheets.current?.children[i] as HTMLImageElement | undefined, corners = vault.cover(u);
      if (!el || !corners) return;
      const out = rack.out[u] > 0.03, faces = out ? lay(el, stage, corners, vault.shape) : 0;
      el.style.opacity = settled && out && faces > 0.25 && el.complete && el.naturalWidth > 0 ? "1" : "0";
    });
    vault.rings.forEach(({ bottom, top }, i) => {
      const el = box.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      const [px, py] = stage.project([vault.rim + 3, (bottom + top) / 2, 0]);
      el.style.transform = `translate(${Math.min(px, right - el.offsetWidth - 4).toFixed(1)}px, ${py.toFixed(1)}px) translateY(-50%)`;
    });
    if (tag.current && over !== null && stage.stacked) tag.current.style.transform = `translate(0, ${free.y}px)`;
    else if (tag.current && over !== null) {
      const a = rack.angleOf(over), r = vault.boxes[over][1][2] + rack.out[over] * REACH, half = vault.boxes[over][1][0], y = vault.boxes[over][1][1];
      const [px, py] = stage.project([Math.sin(a) * r - Math.cos(a) * half, y, Math.cos(a) * r + Math.sin(a) * half]);
      tag.current.style.transform = `translate(${Math.max(free.x + 8, Math.min(px, right - tag.current.offsetWidth - 8)).toFixed(1)}px, ${Math.max(free.y + 4, py - tag.current.offsetHeight - 8).toFixed(1)}px)`;
    }
  }, [stage, vault, rack, over, covers, busy, seen]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => { rack.touch(over); onTouch(over); return () => rack.touch(null); }, [rack, over, onTouch]);
  useEffect(() => { place(); }, [place]);
  useEffect(() => () => { rack.drop(); }, [rack]);

  /** The unit and the ring under a point of the screen. */
  const find = (x: number, y: number): { unit: number | null; ring: number } => {
    const [from, to] = stage.ray(x, y), a = to[0] ** 2 + to[2] ** 2, b = from[0] * to[0] + from[2] * to[2], d = b * b - a * (from[0] ** 2 + from[2] ** 2 - vault.wall ** 2);
    let near = d < 0 ? Infinity : (-b - Math.sqrt(d)) / a, unit: number | null = null;
    const high = near < Infinity ? from[1] + to[1] * near : from[1] - to[1] * (b / a);
    vault.boxes.forEach((part, u) => {
      const t = rack.angleOf(u), s = Math.sin(t), c = Math.cos(t), local = ([px, py, pz]: Vec3): Vec3 => [px * c - pz * s, py, pz * c + px * s], eye = local(from);
      const hit = reach([[eye[0], eye[1], eye[2] - rack.out[u] * REACH], local(to)], part);
      if (hit < near) { near = hit; unit = u; }
    });
    const ring = unit !== null ? rack.layout.seats[unit].ring : vault.rings.reduce((best, r, i) => (Math.abs((r.bottom + r.top) / 2 - high) < Math.abs((vault.rings[best].bottom + vault.rings[best].top) / 2 - high) ? i : best), 0);
    return { unit, ring };
  };

  /* a unit moves when it is pointed at, so what is named is what is taken */
  const under = (e: React.PointerEvent) => { const on = find(e.clientX, e.clientY); return e.pointerType === "mouse" && over !== null ? { unit: over, ring: rack.layout.seats[over].ring } : on; };
  const down = (e: React.PointerEvent) => {
    if (e.button === 0 && hand.current.id < 0 && rack.layout.rings.length && !busy) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, on: under(e), way: "" };
  };
  const move = (e: React.PointerEvent) => {
    const g = hand.current, dx = e.clientX - g.x, dy = e.clientY - g.y, { unit, ring } = g.on;
    if (g.id !== e.pointerId) {
      if (e.pointerType === "mouse" && stage.look.p === 1 && !busy) setOver(find(e.clientX, e.clientY).unit);
      return;
    }
    if (!g.way) {
      /* towards you draws out the unit under the hand, sideways turns its ring */
      if (unit !== null && dy > 6 && dy > Math.abs(dx) && stage.look.p === 1) { g.way = "unit"; rack.take(unit); setOver(unit); setFar(false); }
      else if (Math.abs(dx) > 6) { g.way = "ring"; rack.grab(ring); setOver(null); }
      else return;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (g.way === "unit") { g.x = e.clientX; g.y = e.clientY; return; }
    }
    if (g.way === "unit") {
      rack.draw(dy / clamp(stage.free.h * 0.3, 90, 220));
      const out = rack.out[unit!], now = out > HALF;
      if (now && !far) stage.ripple(e.clientX, e.clientY);
      setFar(now);
      stage.lead = vault.front(unit!);
      stage.lean = 0.55 * Math.min(1, out);
      return;
    }
    /* the rim stays under the finger */
    rack.drag(dx / Math.abs(stage.project([vault.rim, 0, 0])[0] - stage.project([0, 0, 0])[0]), (e.timeStamp - g.at) / 1000);
    Object.assign(g, { x: e.clientX, at: e.timeStamp });
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current, { unit } = g.on, real = e.type === "pointerup";
    if (g.id !== e.pointerId) return;
    g.id = -1;
    if (g.way === "unit") {
      const opens = rack.drop() && real;
      setFar(null);
      stage.lead = null;
      if (opens || e.pointerType !== "mouse") setOver(null);
      if (opens) { rack.choose(unit); onOpen(unit!); }
    } else if (g.way === "ring") rack.release();
    else if (real && stage.look.p === 1 && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 9) {
      if (unit !== null) { setOver(null); onOpen(unit); }
      else stage.ripple(e.clientX, e.clientY);
    }
  };

  return (
    <>
      <div
        className="sg-touch" data-turns={busy ? undefined : ""} data-on={over !== null ? "" : undefined} aria-hidden
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (hand.current.id < 0) setOver(null); }}
      >
        <div ref={sheets}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {seen.map((u) => <img key={u} src={small(covers[u]!, 1080)} alt="" draggable={false} className="sg-board sg-cover" onError={(e) => { if (!e.currentTarget.src.endsWith(covers[u]!)) e.currentTarget.src = covers[u]!; }} />)}
        </div>
      </div>
      <div ref={box} className="sg-labels sg-plates" aria-hidden>{vault.rings.map((r, i) => <span key={i}>{r.name}</span>)}</div>
      <div ref={tag} className="sg-tag" aria-hidden hidden={over === null || busy}>
        {over !== null && <><p>{names[over].title}</p>{far !== null ? <p className="sg-dim">{far ? "Let go to open" : "Pull further to open"}</p> : names[over].line && <p className="sg-dim">{names[over].line}</p>}</>}
      </div>
    </>
  );
}

/** The lockers in a hand: a door is pulled open or pushed shut, and the owner's card on its reel is pulled down through the reader, which opens the next door. Beside them one looks around. For the keyboard the list opens the doors, and Enter pulls the card. */
export function LockersOverlay({ ref, stage, lockers, photo, onTouch, onOpen, onNext, onTip }: {
  ref: Ref<Overlay>; stage: Stage; lockers: Lockers; /** The photo on the card. */ photo: string | null; onTouch: (door: number | null) => void;
  /** A door was opened or shut, by a click or by hand. */ onOpen: (door: number, open: boolean) => void; onNext: () => void; /** What the hand can do right now, or null when it holds nothing. */ onTip: (tip: string | null) => void;
}) {
  const { bank, boxes } = lockers, img = useRef<HTMLImageElement>(null), [card, setCard] = useState(false);
  const hand = useRef({ id: -1, x: 0, y: 0, at: 0, moved: 0, way: "" as "" | "card" | "door" | "turn", on: null as number | "card" | null, hold: [0, 0, 0] as Vec3, off: [0, 0], tip: "" });

  /** Where a part of the card is on the screen: its four corners. */
  const corners = useCallback(([x, y, w, h]: readonly [number, number, number, number]) => [[x, y], [x + w, y], [x + w, y - h], [x, y - h]].map(([u, v]) => stage.project(bank.place([u, v, 0.2])).slice(0, 2) as [number, number]), [stage, bank]);
  /** Where a line of sight meets a door, wherever it has swung to. */
  const leaf = useCallback(([from, to]: [Vec3, Vec3], i: number) => {
    const c = Math.cos(bank.swing[i]), s = Math.sin(bank.swing[i]), h = bank.hinges[i], back = ([x, y, z]: Vec3, off: number): Vec3 => [(x - off) * c + z * s + off, y, z * c - (x - off) * s];
    return reach([back(from, h), back(to, 0)], boxes[i]);
  }, [bank, boxes]);
  /** A door that swings past in front of the card hides the photo on it. */
  const hidden = useCallback(() => {
    const [x, y, w, h] = PASS_PHOTO, at = bank.place([x + w / 2, y - h / 2, 0.2]), p = stage.project(at), line = stage.ray(p[0], p[1] + stage.top), [from, to] = line;
    return boxes.some((_, i) => leaf(line, i) < (at[2] - from[2]) / to[2]);
  }, [stage, bank, boxes, leaf]);
  const place = useCallback(() => {
    const el = img.current;
    if (!el) return;
    const [a, b, , d] = corners(PASS_PHOTO), size = Math.max(8, Math.round(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - a[0], d[1] - a[1])) / 4) * 4);
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, transform: `matrix3d(${warp(size, size, corners(PASS_PHOTO)).join()})`, opacity: stage.look.p === 1 && !hidden() ? "1" : "0" });
  }, [stage, corners, hidden]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  /* other lockers have come: whatever was held is let go of */
  useEffect(() => () => { Object.assign(hand.current, { id: -1, tip: "" }); stage.steady = false; bank.let(); bank.drop(); onTip(null); }, [stage, bank, onTip]);

  /** What is under a point of the screen: the card, or a door wherever it has swung to, or the locker behind it. `room` is how far beside the card still counts. */
  const find = (x: number, y: number, room: number): number | "card" | null => {
    const at = corners(PASS_BOX), xs = at.map((p) => p[0]), ys = at.map((p) => p[1] + stage.top);
    if (x > Math.min(...xs) - room && x < Math.max(...xs) + room && y > Math.min(...ys) - room && y < Math.max(...ys) + room) return "card";
    const line = stage.ray(x, y);
    let near = Infinity, door: number | null = null;
    boxes.forEach((box, i) => { const hit = Math.min(reach(line, box), leaf(line, i)); if (hit < near) { near = hit; door = i; } });
    return door;
  };
  /** A point of a door, `far` from its hinge, on the screen when the door is open this much. */
  const swung = (door: number, far: number, y: number, open: number) => stage.project([bank.hinges[door] + far * Math.cos(open), y, far * Math.sin(open)]);
  const tell = (tip: string) => { const g = hand.current; if (g.tip !== tip) { g.tip = tip; onTip(tip || null); } };

  const down = (e: React.PointerEvent) => {
    const g = hand.current;
    if (e.button !== 0 || g.id >= 0) return;
    const on = stage.look.p === 1 ? find(e.clientX, e.clientY, e.pointerType === "mouse" ? 4 : 16) : null;
    Object.assign(g, { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0, way: "", on });
    if (typeof on === "number" && on < DOORS) {
      /* where on its leaf the door was taken. Near the hinge nobody could move it, so it is held a little further out */
      const [from, to] = stage.ray(e.clientX, e.clientY), open = bank.swing[on], h = bank.hinges[on], c = Math.cos(open), s = Math.sin(open), k = ((from[0] - h) * s - from[2] * c) / (to[2] * c - to[0] * s), far = clamp((from[0] + to[0] * k - h) * c + (from[2] + to[2] * k) * s, 9, 23), y = from[1] + to[1] * k, at = swung(on, far, y, open);
      g.hold = [far, y, 0];
      g.off = [e.clientX - at[0], e.clientY - at[1]];
    }
  };
  const move = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) {
      if (e.pointerType !== "mouse" || g.id >= 0 || stage.look.p < 1) return;
      const on = find(e.clientX, e.clientY, 4);
      if (on === "card" && card) bank.brush((e.clientX - g.x) * 0.4);
      g.x = e.clientX;
      stage.steady = on === "card";
      setCard(on === "card");
      onTouch(on === "card" ? null : on);
      return;
    }
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    g.moved = Math.max(g.moved, Math.hypot(dx, dy));
    if (!g.way) {
      if (g.moved < 6) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      /* a shut door goes to the left, an open one either way. Every other pull looks around */
      const side = Math.abs(dx) > Math.abs(dy) * 0.6, opens = typeof g.on === "number" && g.on < DOORS && side && (dx < 0 || bank.swing[g.on] > 0.5);
      g.way = g.on === "card" ? "card" : opens ? "door" : "turn";
      stage.steady = g.way !== "turn";
      if (g.way === "card") bank.hold();
      else if (g.way === "door") { bank.take(g.on as number); onTouch(null); }
      else { stage.grab(); onTouch(null); Object.assign(g, { x: e.clientX, y: e.clientY, at: e.timeStamp }); return; }
    }
    if (g.way === "turn") {
      stage.drag(dx * 0.6, dy * 0.6, (e.timeStamp - g.at) / 1000);
      Object.assign(g, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    } else if (g.way === "card") {
      const { reel, travel, cord } = bank.parts, a = stage.project([reel[0], reel[1] - cord - 6, reel[2]]), b = stage.project([reel[0], reel[1] - cord - 6 - travel, reel[2]]), depth = dy / (b[1] - a[1]);
      const read = bank.slide(depth);
      tell(depth > READ ? "Let go, or push it up and pull again" : "Pull the card down past the arrows");
      if (read) onNext();
    } else {
      /* the door stands where the point that was taken is closest to the hand */
      const door = g.on as number, [far, y] = g.hold, x = e.clientX - g.off[0], v = e.clientY - g.off[1], now = bank.swing[door];
      let best = Infinity, to = now;
      for (let a = 0; a <= WIDEST; a += 0.02) { const p = swung(door, far, y, a), miss = (p[0] - x) ** 2 + 0.12 * (p[1] - v) ** 2 + 60 * (a - now) ** 2; if (miss < best) { best = miss; to = a; } }
      bank.turn(to);
      tell(to > ENOUGH ? "Let go to leave it open" : "Pull further to open it");
    }
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current, real = e.type === "pointerup";
    if (g.id !== e.pointerId) return;
    g.id = -1;
    stage.steady = false;
    tell("");
    if (g.way === "turn") stage.release();
    else if (g.way === "card") bank.drop();
    else if (g.way === "door") { onOpen(g.on as number, bank.let()); onTouch(null); }
    else if (real && g.moved < 6 && stage.look.p === 1) {
      if (g.on === "card") { onNext(); return; }
      stage.ripple(e.clientX, e.clientY);
      if (g.on !== null) onOpen(g.on, bank.swing[g.on] < ENOUGH);
    }
  };
  return (
    <div
      className="sg-touch" data-turns tabIndex={0} role="group" aria-label="The lockers. The arrow keys turn them, Enter opens the next door."
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onNext(); } else turnWith(stage)(e); }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { setCard(false); if (hand.current.id < 0) { stage.steady = false; onTouch(null); } }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img ref={img} src={small(photo, 640)} alt="" draggable={false} className="sg-board sg-key" onError={(e) => { if (e.currentTarget.src !== photo) e.currentTarget.src = photo; }} />}
    </div>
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
  const hand = useRef<{ id: number; x: number; y: number; t: number; moved: number; way: "look" | "walk" | null }>({ id: -1, x: 0, y: 0, t: 0, moved: 0, way: null });
  /** A corner of a board, or any other point on it, in the scene. */
  const on = useCallback((board: number, u: number, v: number): Vec3 => { const { at, turn } = placeOf(board); return [at[0] + u * Math.cos(turn), at[1] + v, at[2] - u * Math.sin(turn)]; }, []);

  const place = useCallback(() => {
    const at = Math.round(walk.goal), here = stage.look.p === 1 ? walk.stop : -1, el = img.current;
    if (told.current !== at) onAt((told.current = at));
    if (here >= 0 && here !== seen) setSeen(here);
    if (!el || seen < 0) return;
    const { w, h } = boards[seen], corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => stage.project(on(seen, (a * w) / 2, (b * h) / 2)));
    /* someone who looks round may have a part of it behind them */
    if (corners.some((c) => c[2] < 6)) { el.style.opacity = "0"; return; }
    const wide = Math.round(BOARD * stage.cam.f * stage.height * 0.5 / STAND), tall = Math.round((wide * h) / w);
    Object.assign(el.style, { width: `${wide}px`, height: `${tall}px`, transform: `matrix3d(${warp(wide, tall, corners.map(([x, y]) => [x, y])).join()})`, opacity: here === seen && walk.power[seen] === 1 ? "1" : "0" });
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
  /** The street follows the hand, a little faster than the hand itself. */
  const look = (dx: number, dy: number, dt: number) => { const k = 3.2 / (stage.cam.f * stage.height); walk.turn(-dx * k, -dy * k, dt); };
  const move = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id === e.pointerId) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.way) {
        g.moved = Math.hypot(dx, dy);
        if (g.moved <= 6) return;
        /* a mouse has a wheel to walk with, so its hand looks round. A finger walks when it goes up or down, like on a page */
        g.way = e.pointerType === "mouse" || Math.abs(dx) > Math.abs(dy) ? "look" : "walk";
        e.currentTarget.setPointerCapture(e.pointerId);
        setOver(null);
        if (g.way === "look") { walk.hold(); stage.steady = true; }
      } else if (g.way === "walk") walk.scroll(-dy / Math.min(300, stage.free.h * 0.6));
      else look(dx, dy, (e.timeStamp - g.t) / 1000);
      Object.assign(g, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    } else if (e.pointerType === "mouse" && stage.look.p === 1) setOver(find(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    if (g.way === "look") { walk.let(); stage.steady = false; }
    if (e.type !== "pointerup" || g.way || stage.look.p < 1) return;
    const board = find(e.clientX, e.clientY);
    stage.ripple(e.clientX, e.clientY);
    if (board !== null) onPick(board);
  };
  return (
    <div
      className="sg-touch" data-turns data-on={over !== null ? "" : undefined} tabIndex={0} role="group" aria-label="The achievements as screens over a street at night. The left and right arrow keys look around, up and down walk, Enter opens the photo one stands at."
      onKeyDown={(e) => {
        const way = wayOf(e);
        if (!way && (e.key !== "Enter" || e.repeat || walk.stop < 0)) return;
        e.preventDefault(); // or the same press would close the photo again
        if (!way) { onPick(walk.stop); return; }
        if (way[0]) { walk.hold(); walk.turn(way[0] * 0.16, 0, 0.5); walk.let(); } else walk.go(Math.round(walk.goal) - way[1]);
      }}
      onPointerDown={(e) => { if (e.button === 0 && hand.current.id < 0) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0, way: null }; }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setOver(null)}
    >
      {/* the CMS file itself, as sharp as it is */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {seen >= 0 && photos[seen] && <img key={seen} ref={img} src={photos[seen]} alt="" draggable={false} className="sg-board" />}
    </div>
  );
}

/** The real photo over its picture of light, seen through a round window under the pointer. */
export function PhotoOverlay({ ref, stage, src, alt, onOpen }: { ref: Ref<Overlay>; stage: Stage; src: string; alt: string; onOpen?: () => void }) {
  const img = useRef<HTMLImageElement>(null), lens = useRef({ x: 0, y: 0, r: 0, want: 0 });
  const place = useCallback(() => {
    const el = img.current, plane = stage.scene?.plane;
    if (!el || !plane) return;
    const [x0, y0] = stage.project([-plane[0] / 2, plane[1] / 2, 0]), [x1, y1] = stage.project([plane[0] / 2, -plane[1] / 2, 0]), l = lens.current, there = stage.look.p === 1;
    l.r += ((there ? l.want : 0) - l.r) * (stage.still ? 1 : 0.2);
    Object.assign(el.style, {
      left: `${x0.toFixed(2)}px`, top: `${y0.toFixed(2)}px`, width: `${(x1 - x0).toFixed(2)}px`, height: `${(y1 - y0).toFixed(2)}px`,
      opacity: there && l.r > 1 ? "1" : "0", clipPath: `circle(${l.r.toFixed(1)}px at ${(l.x - x0).toFixed(1)}px ${(l.y - y0).toFixed(1)}px)`
    });
  }, [stage]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  useEffect(() => () => { stage.flat = false; }, [stage]);
  const move = (e: React.PointerEvent) => {
    const l = lens.current, r = img.current!.getBoundingClientRect(), in_ = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    if (!l.want) l.r = 0;
    Object.assign(l, { x: e.clientX, y: e.clientY, want: in_ ? Math.min(150, stage.free.w * 0.26) : 0 });
    stage.flat = in_;
  };
  const down = useRef<[number, number] | null>(null);
  return (
    <div
      className="sg-touch" data-photo=""
      onPointerMove={move} onPointerLeave={() => { lens.current.want = 0; stage.flat = false; }}
      onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; move(e); }}
      onPointerUp={(e) => { if (e.pointerType !== "mouse") lens.current.want = 0; if (down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) < 8) onOpen?.(); }}
      onPointerCancel={() => { lens.current.want = 0; }}
    >
      {/* the CMS file itself, so nothing resamples it before the screen does */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} draggable={false} />
    </div>
  );
}

/** What is out around the card: whether the logos are, the one that is pointed at, and whether it stays. */
export type Shown = { out: boolean; at: number | null; held: boolean };

/** The owner's card on its strap: it can be pulled down by hand, and the logos that fly out tell where each technology is used. The text beside it does the same for the keyboard. */
export function PassOverlay({ ref, stage, made, photos, name, line, stack, shown, uses, onShown, onFar }: {
  ref: Ref<Overlay>; stage: Stage; made: Card; photos: string[]; name: string; line: string | null; stack: Tech[]; shown: Shown;
  /** Where a technology is used, as links or only as words. */ uses: (tech: Tech, links: boolean) => ReactNode;
  onShown: (shown: Shown) => void; /** Whether letting go now would count, or null when nothing is held. */ onFar: (far: boolean | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null), first = useRef<HTMLImageElement>(null), tag = useRef<HTMLDivElement>(null), { pass, face, scene } = made;
  const [over, setOver] = useState<"card" | "logo" | null>(null), [second, setSecond] = useState(false);
  const hand = useRef({ id: -1, x: 0, y: 0, last: 0, moved: 0, far: false, on: null as "card" | "strap" | null }), sized = useRef("");
  /** Pixels to a unit of the scene, when nothing moves. */
  const one = useCallback(() => Math.min(stage.free.h / scene.h, stage.free.w / scene.w), [stage, scene]);

  const place = useCallback(() => {
    const card = el.current, px = one(), [x, y, w, h] = face, there = stage.scene === scene;
    if (!card) return;
    const wide = Math.round(w * px), tall = Math.round(h * px), size = `${wide} ${tall}`;
    if (sized.current !== size) { sized.current = size; Object.assign(card.style, { width: `${wide}px`, height: `${tall}px` }); card.style.setProperty("--u", `${px.toFixed(3)}px`); }
    card.style.visibility = there ? "visible" : "hidden";
    if (there) card.style.transform = `matrix3d(${warp(wide, tall, [[x, y], [x + w, y], [x + w, y - h], [x, y - h]].map(([a, b]) => stage.project(pass.place([a, b, 0.5])).slice(0, 2) as [number, number])).join()})`;
    const t = tag.current, logo = shown.at === null ? undefined : pass.logos[shown.at];
    if (!t || !logo) return;
    const { free } = stage, right = free.x + free.w;
    if (stage.stacked) { t.style.maxWidth = ""; t.style.transform = `translate(0, ${(free.y + free.h + 42 - t.offsetHeight).toFixed(1)}px)`; return; }
    /* under the logo or over it, on its side of the card, which it never covers */
    const [lx, ly] = stage.project([logo.x, logo.y, 0]), away = Math.sign(logo.x) || 1, edge = stage.project([away * (made.shape.w / 2 + 1.6), 0, 0])[0], from = away > 0 ? edge : free.x, to = away > 0 ? right : edge;
    t.style.maxWidth = `${Math.min(420, to - from).toFixed(0)}px`;
    const gap = WIDE * 0.6 * pass.sizeOf(shown.at!) * px + 6, deep = t.offsetHeight, under = ly + gap + deep < free.y + free.h;
    t.style.transform = `translate(${clamp(lx - t.offsetWidth / 2, from, Math.max(from, to - t.offsetWidth)).toFixed(1)}px, ${Math.max(free.y, under ? ly + gap : ly - gap - deep).toFixed(1)}px)`;
  }, [stage, pass, face, scene, one, shown.at, made.shape.w]);
  useImperativeHandle(ref, () => ({ place }), [place]);
  /* before the screen shows it, so a label never appears in the wrong place first */
  useLayoutEffect(() => { place(); }, [place]);
  useEffect(() => { const img = first.current; pass.ready = !img || (img.complete && img.naturalWidth > 0); }, [pass]);
  /* what has no place in the picture is only named in the text */
  const at = shown.at !== null && shown.at < pass.logos.length ? shown.at : null, tech = at === null ? undefined : stack[at];
  useEffect(() => { pass.touch(at); return () => pass.touch(null); }, [pass, at]);
  useEffect(() => () => { pass.let(); }, [pass]);

  /** A point of the screen on the plane that the card hangs in. */
  const spot = (x: number, y: number): [number, number] => { const [from, to] = stage.ray(x, y), k = -from[2] / to[2]; return [from[0] + to[0] * k, from[1] + to[1] * k]; };
  /** The logo under a point of the screen. A finger needs more room than a mouse. */
  const logoAt = (x: number, y: number, room: number): number | null => {
    let best = Infinity, at: number | null = null;
    pass.logos.forEach((l, i) => { if (!pass.out || l.light < 0.2) return; const [px, py] = stage.project([l.x, l.y, 0]), d = Math.hypot(px - x, py - (y - stage.top)); if (d < Math.max(room, (WIDE / 2) * pass.sizeOf(i) * one() * 1.1) && d < best) { best = d; at = i; } });
    return at;
  };
  const down = (e: React.PointerEvent) => {
    const g = hand.current, on = pass.on(spot(e.clientX, e.clientY));
    if (e.button !== 0 || g.id >= 0) return;
    Object.assign(g, { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, moved: 0, far: false, on: logoAt(e.clientX, e.clientY, 0) === null ? on : null });
    if (!g.on) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pass.take(spot(e.clientX, e.clientY));
    if (shown.at !== null) onShown({ ...shown, at: null, held: false });
    onFar(false);
  };
  const move = (e: React.PointerEvent) => {
    const g = hand.current, dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.id === e.pointerId) {
      g.moved = Math.max(g.moved, Math.hypot(dx, dy));
      if (!g.on) return;
      pass.pull(dx / one(), -dy / one());
      if (pass.far !== g.far) { g.far = pass.far; if (g.far) stage.ripple(e.clientX, e.clientY); onFar(g.far); }
      return;
    }
    if (e.pointerType !== "mouse" || g.id >= 0) return;
    const at = logoAt(e.clientX, e.clientY, 0), on = at === null && pass.on(spot(e.clientX, e.clientY));
    if (on === "card" && over === "card") pass.brush((e.clientX - g.last) / one());
    g.last = e.clientX;
    setOver(at !== null ? "logo" : on ? "card" : null);
    setSecond(on === "card");
    if (!shown.held && at !== shown.at) onShown({ ...shown, at });
  };
  const up = (e: React.PointerEvent) => {
    const g = hand.current, real = e.type === "pointerup", tap = real && g.moved < 8;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    if (g.on) {
      const far = pass.let();
      onFar(null);
      if (real && far) onShown({ out: !shown.out, at: null, held: false });
      else if (tap && e.pointerType !== "mouse") setSecond((v) => !v);
      return;
    }
    if (!tap) return;
    const at = logoAt(e.clientX, e.clientY, e.pointerType === "mouse" ? 0 : 26);
    onShown({ ...shown, at, held: at !== null });
    if (at === null) stage.ripple(e.clientX, e.clientY);
  };
  return (
    <>
      <div className="sg-touch" data-pass={over ?? ""} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { setOver(null); setSecond(false); if (!shown.held && shown.at !== null) onShown({ ...shown, at: null }); }}>
        <div ref={el} className="sg-card" data-second={(second && photos.length > 1) || undefined} data-small={made.shape.h < 40 || undefined}>
          {photos.length > 0 && (
            <p>
              {photos.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={url} ref={i === 0 ? first : undefined} src={small(url, 640)} alt={i === 0 ? name : ""} draggable={false} onLoad={() => { if (i === 0) pass.ready = true; }} onError={(e) => { if (e.currentTarget.src !== url) e.currentTarget.src = url; else if (i === 0) pass.ready = true; }} />
              ))}
            </p>
          )}
          <strong aria-hidden>{name}</strong>
          {line && <span aria-hidden>{line}</span>}
        </div>
      </div>
      <div ref={tag} className="sg-tag sg-uses" data-held={shown.held || undefined} aria-hidden={!shown.held} hidden={!tech}>
        {tech && <><p>{tech.name}</p><p className="sg-dim">{uses(tech, shown.held)}</p></>}
      </div>
    </>
  );
}
