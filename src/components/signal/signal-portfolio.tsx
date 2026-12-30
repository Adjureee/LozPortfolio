"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { NOTICE } from "@/components/public/contact-form";
import type { Repo } from "@/lib/github";
import { languagesOf, layersOf, shareOf, talliesOf, type FileLayer, type RepoFiles, type RepoHistory, type SourceFile } from "@/lib/evidence-rules";
import type { PortfolioData } from "@/lib/types";
import { Bar } from "./bar";
import { clamp, fitted, type Scene, unhurried } from "./engine/cloud";
import { Letters } from "./engine/letters";
import { MOST, WIDE } from "./engine/pass";
import { Stage } from "./engine/stage";
import { Inspector } from "./inspector";
import { BENCH, hashOf, HOME, newestFirst, partsOf, PLACES, placesOf, routeOf, small, stackOf, unitsOf, type Place, type Route, type Unit } from "./model";
import { EXAMPLES } from "./bench";
import { BenchPanel, edit, type Caret, type Fields } from "./bench-panel";
import { BenchOverlay, CoreOverlay, FieldOverlay, LockersOverlay, PassOverlay, PhotoOverlay, StreetOverlay, TurnOverlay, VaultOverlay, type Hold, type Overlay, type Shown } from "./overlay";
import { nameIn } from "./engine/bank";
import { LONG } from "./engine/walk";
import { About, Achievements, Contact, Experience, onCard, Plain, Projects, recordsOf, rowLine, Uses, Work, type Pointed, type View } from "./panels";
import { bench, Reader, type Bench } from "./scenes/bench";
import { core, playedTo, tintOf, type Core } from "./scenes/core";
import { history } from "./scenes/history";
import { lockers, type Lockers } from "./scenes/lockers";
import { picture, quiet } from "./scenes/picture";
import { hand, isTraced } from "./scenes/hand";
import { card, type Card } from "./scenes/pass";
import { street, type Street } from "./scenes/street";
import { vault, type Vault } from "./scenes/vault";
import "./signal.css";

const FIRST: View = { side: "Inside", shot: 0 };
const TRY: View = { side: "Try it", shot: 0 };
const NONE: Shown = { out: false, at: null, held: false };
/** The picture is above the text. The same words are in signal.css. */
const STACKED = "(max-width: 900px) and (orientation: portrait), (max-width: 640px)";
/** Set once the opening has been seen or skipped. */
const SEEN = "signal-opening";

type Opened = { unit: string; core: Core; files: SourceFile[]; layers: FileLayer[]; repo: RepoFiles | null };

/** How many lights a picture is drawn with. The street is the largest of them, and takes all that the stage has. */
const LIGHTS = 180_000, STAGE = 230_000, PHONE = 100_000;

/** A photo the browser lets us read point by point. */
async function photoFrom(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  return img;
}

/** A picture small enough to be drawn in dots, read beside the page so that nothing on it has to wait. Our own image route makes the small copy; without it the original is used. */
async function coverFrom(url: string, wide = 220): Promise<ImageBitmap> {
  for (const from of new Set([small(url, 640), url])) {
    const answer = await fetch(from, { signal: AbortSignal.timeout(6000) }).catch(() => null);
    if (answer?.ok) return createImageBitmap(await answer.blob(), { resizeWidth: wide, resizeQuality: "high" });
  }
  throw new Error("no answer");
}

/** The same, or null when there is none, or when it does not come in time. */
const drawable = (url: string | null | undefined, wide?: number): Promise<ImageBitmap | null> => (url
  ? Promise.race([coverFrom(url, wide), new Promise<null>((late) => setTimeout(late, 4000, null))]).catch((error) => { console.warn("This picture could not be read:", url, error); return null; })
  : Promise.resolve(null));

/** The typeface for words that are drawn in lights, once it is there. */
async function fontOf(el: Element, name = "--font-display"): Promise<string> {
  const family = getComputedStyle(el).getPropertyValue(name) || "sans-serif";
  await document.fonts.load(`600 20px ${family}`).catch(() => null);
  return family;
}

/** The opening plays for someone who comes in by the front door, once a visit. */
function comesIn(): boolean {
  try { return ["", "#home"].includes(location.hash) && !sessionStorage.getItem(SEEN); } catch { return false; }
}

/** The home page: one picture made of light, and beside it the text that says what it shows. */
export function SignalPortfolio({ data, repos, histories, languages, madeWith }: { data: PortfolioData; repos: Repo[]; histories: Record<string, RepoHistory>; /** What each repository is mostly written in. */ languages: Record<string, string[]>; /** What this site is made with. */ madeWith: string[] }) {
  const { config, contacts, experiences, achievements } = data, name = config?.display_name?.trim() || "John Lyold Lozada";
  const units = useMemo(() => unitsOf(data.projects, repos), [data.projects, repos]);
  const stack = useMemo(() => stackOf(units, languages, madeWith), [units, languages, madeWith]);
  const awards = useMemo(() => newestFirst(achievements, (a) => a.date), [achievements]);
  const records = useMemo(() => recordsOf(experiences), [experiences]);
  const places = useMemo(() => placesOf(data, repos), [data, repos]);

  /** "html" is the page as the server sent it, "off" means this device cannot draw the picture and gets every part as text. */
  const [state, setState] = useState<"html" | "loading" | "on" | "off">("html");
  const [asked, setRoute] = useState<Route>(HOME), route = places.some((p) => p.place === asked.place) ? asked : HOME;
  const [stage, setStage] = useState<Stage | null>(null);
  const [views, setViews] = useState<Record<string, View>>({});
  const [files, setFiles] = useState<Record<string, RepoFiles | null>>({});
  const [apart, setApart] = useState(0);
  const [pointed, setPointed] = useState<Pointed>(null);
  /** The folder that is lifted out of an opened project, and the step of its ring up to which the commits are shown. */
  const [lifted, setLifted] = useState<number | null>(null), [when, setWhen] = useState<number | null>(null), found = useRef(false);
  const putBack = useCallback(() => { setLifted(null); setWhen(null); }, []);
  /** The calendar of all commits: played as the opening, or kept open to read. */
  const [turned, setCalendar] = useState<"opening" | "open" | null>(null);
  /** The project or door pointed at, in the picture or in the list. */
  const [touched, setTouched] = useState<number | null>(null), chosen = useRef<number | null>(null);
  /** The locker that stands open, or the last one that did. What a hand at the lockers can do right now. */
  const [door, setDoor] = useState(0), [shut, setShut] = useState(false), [bank, setBank] = useState<Lockers | null>(null), [tip, setTip] = useState<string | null>(null);
  /** The record it belongs to, and its first door. */
  const job = Math.max(0, records.findIndex((r) => door < r.from + r.points.length)), first = records[job]?.from ?? 0;
  /** Which street, and the board in it that the visitor goes to or stands at: 0 is the whole street. */
  const [spot, setSpot] = useState({ street: 0, at: 0 }), spotted = useRef(spot), [road, setRoad] = useState<Street | null>(null), posters = useRef<Promise<(ImageBitmap | null)[]> | null>(null);
  /** The owner's card, what is out around it, and whether letting go of it now would count. */
  const [badge, setBadge] = useState<Card | null>(null), [shown, setShown] = useState(NONE), [far, setFar] = useState<boolean | null>(null), threw = useRef(false);
  /** What is written in the contact form, as lights in the open hand. */
  const [letters] = useState(() => new Letters());
  const [inspecting, setInspecting] = useState<{ title: string; shots: Unit["media"]; at: number } | null>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  /** The tool definition that mcp-bench checks, and its page of lights. */
  const [draft, setDraft] = useState(EXAMPLES[0].draft), [caret, setCaret] = useState<Caret>(null), [page, setPage] = useState<Bench | null>(null), [reader] = useState(() => new Reader()), fields = useRef<Fields>({ name: null, text: null, json: null }), version = useRef(0);

  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), words = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null), overlay = useRef<Overlay>(null);
  const kept = useRef(new Map<string, Scene>()), cores = useRef(new Map<string, Opened>()), from = useRef<[number, number]>([0.7, 0.4]);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [store, setStore] = useState<Vault | null>(null), covers = useRef<Promise<(ImageBitmap | null)[]> | null>(null), pulled = useRef<{ unit: string; out: Promise<void> | null }>({ unit: "", out: null });

  const unit = units.find((u) => u.id === route.unit) ?? null, view = (unit && views[unit.id]) || (unit?.repo === BENCH ? TRY : FIRST), trying = unit !== null && view.side === "Try it";
  const inside = unit !== null && view.side === "Inside", repoFiles = unit?.repo ? files[unit.repo] : null, waiting = Boolean(inside && unit?.repo && repoFiles === undefined);
  const shots = unit?.media.filter((m) => m.group === view.side) ?? [], shot = shots[view.shot] ?? null;
  /** The photo that the picture is made of right now. */
  const photo = route.place === "contact" ? config?.hover_avatar_url ?? config?.avatar_url ?? null
    : unit ? shot?.url ?? null : null;

  const read = useMemo(() => Object.values(histories).filter((h) => !h.partial && h.commits.length > 0), [histories]);
  const calendar = route.place === "about" && read.length > 0 ? turned : null, dated = calendar !== null;
  const field = useMemo(() => (stage && dated ? history("calendar", read, stage.width < 760 ? 3 : 4, stage.width < 760 ? 1.4 : 1) : null), [stage, dated, read]);
  const names = useMemo(() => units.map((u) => ({ title: u.title, line: rowLine(u, u.repo ? histories[u.repo] : undefined) })), [units, histories]);

  /* ── the address is the state: Back, links and reloads all work ── */
  const go = useCallback((to: Route) => { if (location.hash !== hashOf(to)) location.hash = hashOf(to); }, []);
  useEffect(() => {
    const read = () => {
      setRoute((old) => { const now = routeOf(location.hash, units); return now.place === old.place && now.unit === old.unit ? old : now; });
      setPointed(null);
      setApart(0);
      putBack();
      setShown((s) => (s.out ? { ...NONE, out: true } : NONE));
      setTouched(null);
      chosen.current = null;
      setSpot({ street: 0, at: 0 });
    };
    read();
    const leave = () => { read(); setCalendar(null); };
    window.addEventListener("hashchange", leave);
    return () => window.removeEventListener("hashchange", leave);
  }, [units, putBack]);

  /* ── the picture ── */
  /* after the first paint: starting the graphics can take a while, and the words should not wait for it */
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    let t = 0;
    const frame = requestAnimationFrame(() => { t = window.setTimeout(() => setPainted(true)); });
    return () => { cancelAnimationFrame(frame); clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (!painted) return;
    let s: Stage;
    const stacked = window.matchMedia(STACKED), still = window.matchMedia("(prefers-reduced-motion: reduce)"), view = window.visualViewport, page = root.current!;
    const fail = (error: unknown) => {
      console.warn("The picture could not start:", error);
      setCalendar(null);
      setState("off");
    };
    try {
      s = new Stage(canvas.current!, stacked.matches && window.innerWidth < 760 ? PHONE : STAGE);
    } catch (error) {
      fail(error);
      return;
    }
    s.onFail = fail;
    /* the keyboard of a phone lies over the page, so the page moves into the part that is left */
    const above = () => (view && stacked.matches && view.scale < 1.01 && window.innerHeight - view.height > 120 ? [Math.round(view.offsetTop), Math.round(view.height)] as const : null);
    let room = above();
    const fit = () => {
      /* leaving the page changes its size one last time, before the clean-up below has run */
      if (!page.isConnected) return;
      page.style.cssText = room ? `top: ${room[0]}px; height: ${room[1]}px` : "";
      if (room) page.dataset.typing = room[1] < 420 ? "short" : "";
      else delete page.dataset.typing;
      const { width: w, height: h, top: from } = page.getBoundingClientRect(), top = bar.current!.getBoundingClientRect().bottom - from, box = words.current!.getBoundingClientRect();
      const free = stacked.matches ? { x: 0, y: top, w, h: Math.max(140, box.top - from - top - 18) } : { x: box.right + 12, y: top + 4, w: Math.max(200, w - box.right - 28), h: Math.max(160, h - top - 46) };
      s.still = still.matches;
      s.stacked = stacked.matches;
      s.top = from;
      s.resize(w, h, window.devicePixelRatio || 1, free);
    };
    const moved = () => {
      const now = above();
      if (String(now) === String(room)) return;
      const opened = now && !room;
      room = now;
      fit();
      if (opened) document.activeElement?.scrollIntoView({ block: "nearest" });
    };
    const look = (e: PointerEvent) => {
      from.current = [e.clientX / s.width, (e.clientY - s.top) / s.height];
      s.pointer = { x: from.current[0], y: from.current[1], over: e.pointerType === "mouse" };
    };
    const lifted = (e: PointerEvent) => { if (e.pointerType !== "mouse") s.pointer.over = false; };
    const away = () => { s.pointer.over = false; };
    fit();
    setStage(s);
    setState("loading");
    if (!still.matches && comesIn()) setCalendar("opening");
    s.run();
    window.addEventListener("resize", fit);
    /* on a phone the text is higher in one place than in another, and the picture gets what is left */
    const watch = new ResizeObserver(fit);
    watch.observe(words.current!);
    view?.addEventListener("resize", moved);
    view?.addEventListener("scroll", moved);
    window.addEventListener("pointermove", look, { passive: true });
    window.addEventListener("pointerdown", look, { passive: true });
    window.addEventListener("pointerup", lifted);
    window.addEventListener("pointercancel", lifted);
    document.documentElement.addEventListener("pointerleave", away);
    still.addEventListener("change", fit);
    document.body.dataset.signal = "1";
    return () => {
      window.removeEventListener("resize", fit);
      watch.disconnect();
      view?.removeEventListener("resize", moved);
      view?.removeEventListener("scroll", moved);
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
      window.removeEventListener("pointerup", lifted);
      window.removeEventListener("pointercancel", lifted);
      document.documentElement.removeEventListener("pointerleave", away);
      still.removeEventListener("change", fit);
      delete document.body.dataset.signal;
      s.close();
      setStage(null);
    };
  }, [painted]);

  /* the files of a project come when it is opened */
  const wanted = inside && unit?.repo ? unit.repo : null;
  useEffect(() => {
    if (!wanted || files[wanted] !== undefined) return;
    let gone = false;
    fetch(`/api/evidence/${wanted}`, { signal: AbortSignal.timeout(12_000) })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((found: RepoFiles | null) => { if (!gone) setFiles((all) => ({ ...all, [wanted]: found })); });
    return () => { gone = true; };
  }, [wanted, files]);

  /* any key, tap or turn of the wheel ends the opening */
  useEffect(() => {
    if (calendar !== "opening") return;
    const end = () => setCalendar(null), signs = ["keydown", "pointerdown", "wheel"] as const;
    signs.forEach((sign) => window.addEventListener(sign, end, { passive: true }));
    return () => {
      signs.forEach((sign) => window.removeEventListener(sign, end));
      try { sessionStorage.setItem(SEEN, "1"); } catch { /* it plays again next time */ }
    };
  }, [calendar]);

  /** The covers for the vault. What does not come in time is left out, and the unit shows its name. */
  const fronts = useMemo(() => units.map((u) => u.media.find((m) => m.group === "Screens")?.url ?? null), [units]);
  const coversOf = useCallback(() => (covers.current ??= Promise.all(fronts.map((url) => drawable(url)))), [fronts]);
  const postersOf = useCallback(() => (posters.current ??= Promise.all(awards.map((a) => drawable(a.image_url, 360)))), [awards]);
  const idle = state === "on" && calendar === null;
  useEffect(() => {
    if (!idle) return;
    const t = setTimeout(() => { coversOf(); postersOf(); }, 1200);
    return () => clearTimeout(t);
  }, [idle, coversOf, postersOf]);

  /** Shows a scene, spreading from where the visitor last pointed. */
  const show = useCallback((s: Stage, next: Scene) => {
    const [x, y] = from.current;
    s.show(next, [(x - 0.6) * 150, (0.5 - y) * 100, 0]);
    setScene(next);
  }, []);

  useEffect(() => {
    if (!stage) return;
    let gone = false;
    const keep = (key: string, make: () => Scene) => {
      const known = kept.current.get(key);
      if (known) return known;
      const made = make();
      kept.current.set(key, made);
      if (kept.current.size > 6) kept.current.delete(kept.current.keys().next().value!);
      return made;
    };
    const fine = Math.min(stage.free.w, stage.free.h) * Math.min(window.devicePixelRatio || 1, 2);
    if (field) { show(stage, field.scene); return; }
    /* a project opened from the vault slides out of it first */
    if (unit && store && stage.scene === store.scene && pulled.current.unit !== unit.id) {
      const at = units.indexOf(unit);
      stage.lead = store.front(at);
      stage.lean = 1;
      stage.picked = -9;
      pulled.current = { unit: unit.id, out: store.rack.pull(at) };
    }
    const out = pulled.current.unit === unit?.id ? pulled.current.out : null;
    if (inside && unit) {
      if (waiting) return;
      let o = cores.current.get(unit.id);
      if (!o) {
        const real = repoFiles?.files.length ? repoFiles : null, parts = partsOf(unit.tech);
        const list: SourceFile[] = real?.files ?? parts.flatMap((p) => p.parts.map((part): SourceFile => [part, 2400]));
        let n = 0;
        const layers = real ? layersOf(list) : parts.map((p) => ({ name: p.name, files: p.parts.map(() => n++) }));
        o = { unit: unit.id, files: list, layers, repo: real, core: core(`work ${unit.id}`, list, layers, (unit.repo && histories[unit.repo]?.commits) || [], stage.width < 760 ? 1.45 : 1) };
        cores.current.set(unit.id, o);
      }
      const ready = o;
      Promise.resolve(out).then(() => { if (!gone) { setOpened(ready); show(stage, ready.core.scene); } });
      return () => { gone = true; };
    }
    setOpened(null);
    if (route.place === "projects" && !unit && units.length > 0) {
      pulled.current.unit = "";
      Promise.all([coversOf(), fontOf(canvas.current!)]).then(async ([found, family]) => {
        if (gone) return;
        const key = `vault ${found.filter(Boolean).length} ${stage.width < 760}`;
        let v = store;
        if (v?.scene.key !== key) {
          v = await unhurried(vault(key, units.map((u, i) => ({ title: u.title, ring: u.ring, cover: found[i], commits: (u.repo && histories[u.repo]?.commits) || [] })), name, family, Math.min(stage.capacity, LIGHTS), Math.round(Math.max(54, Math.min(96, fine * 0.093))), stage.width < 760));
          if (gone) return;
          if (!stage.still) v.rack.deal();
          setStore(v);
        }
        v.rack.choose(chosen.current);
        show(stage, v.scene);
      });
      return () => { gone = true; };
    }
    if (trying) {
      /* while the page is still taking in the last change, someone is typing: the next one waits for a pause */
      const pause = new Promise((go) => setTimeout(go, stage.look.p < 1 && stage.scene?.like ? 130 : 0));
      Promise.all([fontOf(canvas.current!, "--font-sans"), fontOf(canvas.current!), out, pause]).then(async ([sans, display]) => {
        if (gone) return;
        const made = await unhurried(fitted(Math.min(stage.capacity, LIGHTS), function* (q) { return bench(`bench ${++version.current}`, draft, { sans, display }, reader, q); }));
        if (gone) return;
        setPage(made);
        show(stage, made.scene);
      });
      return () => { gone = true; };
    }
    if (route.place === "experience" && records.length > 0) {
      fontOf(canvas.current!).then(async (family) => {
        if (gone) return;
        const key = `lockers ${job} ${stage.width < 760}`;
        let l = bank;
        if (l?.scene.key !== key) {
          l = await unhurried(lockers(key, records.map(({ job, points }) => ({ title: job.title, dates: job.date_range ?? "", doors: points.map(nameIn) })), job, family, Math.min(stage.capacity, LIGHTS), stage.width < 760));
          if (gone) return;
          setBank(l);
        }
        show(stage, l.scene);
      });
      return () => { gone = true; };
    }
    if (route.place === "achievements" && awards.length > 0) {
      Promise.all([postersOf(), fontOf(canvas.current!)]).then(async ([found, family]) => {
        if (gone) return;
        const from = spot.street * LONG, key = `street ${spot.street} ${found.filter(Boolean).length} ${stage.width < 760}`;
        let r = road;
        if (r?.scene.key !== key) {
          r = await unhurried(street(key, awards.slice(from, from + LONG).map((a, i) => ({ title: a.title, date: a.date, photo: found[from + i] })), family, stage.capacity, stage.width < 760));
          if (gone) return;
          r.walk.go(spotted.current.at);
          setRoad(r);
        }
        show(stage, r.scene);
      });
      return () => { gone = true; };
    }
    if (route.place === "about") {
      Promise.all([fontOf(canvas.current!), import("./logos").then((m) => m.LOGOS).catch((): Record<string, undefined> => ({}))]).then(([family, logos]) => {
        if (gone) return;
        /* a low window gives the card more of its height */
        const little = stage.stacked || stage.free.h < 520, tall = little ? 66 : Math.max(100, stage.free.h / 9.2), marks = stack.slice(0, MOST).map((t) => ({ name: t.name, ...logos[t.name] })), key = `card ${little} ${marks.map((m) => m.name).join()}`;
        let c = badge;
        if (c?.scene.key !== key) {
          c = card(key, marks, family, Math.round(clamp(((stage.free.h / tall) * WIDE * Math.min(window.devicePixelRatio || 1, 2)) / 1.55, 30, 60)), little, tall);
          setBadge(c);
        }
        /* the card falls in anew, and logos that were out come out of it again */
        if (stage.scene !== c.scene) { c.pass.drop(); c.pass.throw(threw.current); }
        show(stage, c.scene);
      });
      return () => { gone = true; };
    }
    if (!photo) { show(stage, keep("quiet", quiet)); return; }
    Promise.all([route.place === "contact" ? coverFrom(photo, 640).then((p) => (isTraced(p) ? p : null)) : null, out]).then(async ([open]) => {
      if (gone) return;
      /* as many lights as the screen can show apart from each other, and as the device can draw */
      const across = (apart: number, most: number) => Math.round(Math.max(140, Math.min(most, fine / apart)));
      if (open) {
        const key = `hand ${photo}`, made = kept.current.get(key) ?? { ...await unhurried(hand(open, across(3.5, 260), letters)), key };
        const scene = keep(key, () => made);
        if (!gone) show(stage, scene);
        return;
      }
      const img = await photoFrom(photo);
      if (!gone) show(stage, keep(`sheet ${photo}`, () => picture(`sheet ${photo}`, img, stage.width < 760 ? 170 : 250)));
    }).catch((error) => {
      console.warn("This photo could not be read:", photo, error);
      if (!gone) show(stage, keep("quiet", quiet));
    });
    return () => { gone = true; };
  }, [stage, unit, inside, waiting, repoFiles, photo, route.place, histories, show, field, store, units, name, coversOf, records, bank, job, awards, postersOf, road, spot.street, trying, draft, reader, stack, badge, letters]);
  useEffect(() => {
    if (stage) stage.onFrame = () => {
      overlay.current?.place();
      setState("on");
      if (calendar === "opening" && stage.scene === field?.scene && stage.look.replay === 1) setCalendar(null);
    };
  }, [stage, calendar, field]);
  useEffect(() => { threw.current = shown.out; badge?.pass.throw(shown.out); }, [badge, shown.out]);
  const atVault = route.place === "projects" && !unit, atBank = route.place === "experience";
  useEffect(() => { if (stage && (atVault || atBank)) stage.picked = touched === null || (atBank && !shut && touched === door) ? -9 : atBank ? touched - first : touched; }, [stage, atVault, atBank, touched, first, scene, shut, door]);
  useEffect(() => { bank?.bank.open(shut ? null : door - first); }, [bank, door, first, shut]);
  const openDoor = (at: number, open: boolean) => { if (open) { setDoor(at); setShut(false); } else if (at === door) setShut(true); };
  /** The card was read: the next door opens, after the last one the first. */
  const doors = records.reduce((n, r) => n + r.points.length, 0), nextDoor = () => { if (doors > 0) openDoor(shut ? door : (door + 1) % doors, shut || doors > 1); };
  useEffect(() => { bank?.bank.touch(atBank && touched !== null ? touched - first : null); }, [bank, atBank, touched, first]);
  useEffect(() => { if (stage) stage.apart = apart; }, [stage, apart, opened]);
  /* the folder in the hand, and the day that its commits are shown up to */
  const past = unit?.repo ? histories[unit.repo] : undefined, tallies = useMemo(() => (past && !past.partial ? talliesOf(past.commits) : []), [past]);
  useEffect(() => {
    const lifts = opened?.core.lifts;
    lifts?.lift(lifted);
    /* what was lifted in the picture is read in the text */
    if (lifted !== null && found.current) words.current?.querySelector(".sg-folders")?.scrollIntoView({ block: stage?.stacked ? "start" : "nearest", behavior: stage?.still ? "auto" : "smooth" });
    found.current = false;
    return () => lifts?.lift(null);
  }, [opened, lifted, stage]);
  useEffect(() => { if (stage) stage.until = when === null || !tallies[when] ? null : playedTo(tallies[when].total, tallies.at(-1)!.total); }, [stage, when, tallies, opened]);
  const hold: Hold = { lifted, onLift: setLifted, when, onWhen: setWhen, tallies, whose: shareOf(past) !== null };
  useEffect(() => { if (stage) stage.group = pointed && { kind: pointed.kind, ids: pointed.kind === 1 ? pointed.ids : undefined }; }, [stage, pointed, opened]);

  /* ── the street ── */
  const atStreet = route.place === "achievements", from_ = spot.street * LONG;
  const setAt = useCallback((at: number) => setSpot((old) => (old.at === at ? old : { ...old, at })), []);
  useEffect(() => { spotted.current = spot; }, [spot]);
  /** Walks to the board of an award, in another street when it hangs there. -1 goes back to where the street begins. */
  const walkTo = (award: number) => {
    const next = award < 0 ? { ...spot, at: 0 } : { street: Math.floor(award / LONG), at: (award % LONG) + 1 };
    setSpot(next);
    if (next.street === spot.street) road?.walk.go(next.at);
  };

  /* the wheel pulls an opened project apart, walks down the street, and goes from place to place everywhere else */
  const wheel = useRef({ sum: 0, at: 0, moved: 0 });
  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || !stage) return;
    const w = wheel.current, now = e.timeStamp;
    if (inside) { setApart((a) => Math.max(0, Math.min(1, a + e.deltaY * 0.0016))); return; }
    const by = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    if (atStreet && road && scene === road.scene) {
      if (road.walk.scroll(clamp(by * 0.0024, -0.4, 0.4))) { w.moved = now; w.sum = 0; return; }
      const next = (spot.street + Math.sign(by)) * LONG + (by < 0 ? LONG - 1 : 0);
      if (now - w.moved > 900 && awards[next]) { w.moved = now; walkTo(next); return; }
    }
    if (now - w.at > 220) w.sum = 0;
    w.at = now;
    w.sum += by;
    if (Math.abs(w.sum) < 50 || now - w.moved < 900 || unit) return;
    const next = places[places.findIndex((p) => p.place === route.place) + Math.sign(w.sum)];
    w.sum = 0;
    w.moved = now;
    if (next) go({ place: next.place, unit: null });
  };

  /* a door or a board chosen in the picture is read in the list */
  useEffect(() => {
    const behavior = stage?.still ? "auto" : "smooth", line = words.current?.querySelector("[data-open]");
    if (line) line.scrollIntoView({ block: line.matches("article") ? "start" : "nearest", behavior });
    else words.current?.scrollTo({ top: 0, behavior });
  }, [door, spot, stage]);
  /* what had the focus may be gone with the old text. Someone who comes back with the keyboard goes on at the project they left */
  const before = useRef<string | null>(null), typed = useRef(false), label = unit?.title ?? PLACES.find((p) => p.place === route.place)!.label;
  useEffect(() => {
    const left = !route.unit && typed.current && before.current && hashOf({ place: "projects", unit: before.current }), el = words.current!, has = document.activeElement;
    before.current = route.unit;
    if (state === "off") return;
    el.scrollTo(0, 0);
    if (state === "html" || (has !== document.body && has !== el && !has?.closest("[hidden]"))) return;
    const row = left && [...el.querySelectorAll<HTMLElement>(".sg-rows a")].find((a) => a.getAttribute("href") === left);
    if (row) row.focus();
    else el.focus({ preventScroll: true });
  }, [route, state]);
  /* in Contact the form itself says what became of the message */
  useEffect(() => { if (route.place === "contact") toast.dismiss(NOTICE); }, [route.place]);
  useEffect(() => {
    if (route.place === "about") return;
    const old = document.title;
    document.title = `${label} | ${name}`;
    return () => { document.title = old; };
  }, [route.place, label, name]);
  useEffect(() => {
    const press = () => { typed.current = false; };
    const key = (e: KeyboardEvent) => {
      typed.current = true;
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (lifted !== null || when !== null) { putBack(); return; }
      const now = routeOf(location.hash, units);
      if (now.unit) go({ place: "projects", unit: null });
      else if (now.place === "about") setShown((s) => (s.at !== null ? { ...s, at: null, held: false } : s.out ? NONE : s));
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", press);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", press); };
  }, [go, units, lifted, when, putBack]);

  const all = state === "html" || state === "off", drawn = state === "on" && !!stage && scene !== null;
  const setView = (v: View) => { putBack(); if (unit) setViews((old) => ({ ...old, [unit.id]: v })); };
  const tool = <BenchPanel draft={draft} fields={fields} onDraft={setDraft} onCaret={setCaret} onPoint={setPointed} />;
  const panel: Record<Place, ReactNode> = {
    about: <About config={config} contacts={contacts} name={name} histories={histories} stack={stack} units={units} shown={shown} onShown={all ? undefined : (next) => { setCalendar(null); setShown(next); }} calendar={calendar === "open"} onCalendar={all ? undefined : () => { setShown(NONE); setCalendar((c) => (c === "open" ? null : "open")); }} onGo={all ? undefined : go} />,
    projects: unit && !all ? (
      <Work
        unit={unit} owner={name} history={unit.repo ? histories[unit.repo] : undefined} waiting={unit.repo !== null && opened?.unit !== unit.id} view={view} apart={apart > 0.5} tool={unit.repo === BENCH ? tool : undefined} hold={hold}
        inside={opened?.unit === unit.id && opened.repo ? {
          repo: opened.repo.repo, files: opened.files, layers: opened.layers, shown: opened.files.length, total: opened.repo.total, asOf: opened.repo.asOf,
          languages: languagesOf(opened.files).map((l) => ({ ...l, colour: `rgb(${tintOf(l.name).map((v) => Math.round(v * 255)).join(" ")})` }))
        } : null}
        onView={setView} onGo={go} onApart={() => setApart((a) => (a > 0.5 ? 0 : 1))} onPoint={setPointed} onOpen={(at) => setInspecting({ title: unit.title, shots, at })}
      />
    ) : <><Projects units={units} histories={histories} onGo={all ? undefined : go} at={touched} onPreview={(at) => { setTouched(at); chosen.current = at; store?.rack.choose(at); }} />{all && units.map((u) => <Plain key={u.id} unit={u} tool={u.repo === BENCH && state === "off" ? tool : undefined} />)}</>,
    experience: <Experience records={records} open={shut ? -1 : door} at={touched} onOpen={all ? undefined : (at) => openDoor(at, shut || at !== door)} onPoint={setTouched} />,
    achievements: <Achievements awards={awards} at={spot.at ? from_ + spot.at - 1 : -1} onAt={all ? undefined : walkTo} />,
    contact: (
      <Contact
        contacts={contacts} onSending={(on) => letters.hold(on)} onSuccess={() => { letters.send(); if (!scene?.ways) stage?.thank(); }}
        /* they come out of the side of the field that is next to the hand */
        onLetters={(n, field) => letters.type(n, stage?.stacked ? [field.x + field.width / 2, field.y] : [field.right, field.y + field.height / 2])}
      />
    )
  };
  /** What a mouse can do here, and what a finger can. */
  const hint = trying ? ["Click a word to change it, drag to turn the page", "Tap a word to change it, drag to turn the page"]
    : inside && lifted !== null ? [opened?.repo ? "Click a file to open it on GitHub, click beside it to put the folder back" : "Click beside it to put it back", "Tap a file to read it, tap beside it to put the folder back"]
    : inside ? [`Click a folder to lift it out, ${tallies.length > 1 ? "drag the ring to go back in time, " : ""}scroll to pull apart`, `Tap a folder to lift it out${tallies.length > 1 ? ", drag the ring to go back in time" : ", drag to turn"}`]
    : atVault && units.length > 0 ? ["Drag sideways to turn a ring, pull a project down to open it", "Swipe to turn a ring, pull a project down to open it"]
    : calendar === "opening" ? ["Any key skips this", "Tap to skip this"]
    : atBank && records.some((r) => r.points.length) ? tip ? [tip, tip] : doors > 1 ? ["Pull the card down to open the next door, or pull a door by hand", "Pull the card down, or pull a door by hand"] : ["Pull the card down, or pull the door by hand", "Pull the card down, or pull the door by hand"]
    : atStreet && awards.length ? ["Scroll to walk, drag to look around, click a screen to stop at it", "Swipe up to walk, sideways to look around"]
    : field ? ["Drag to turn, click a light to open it on GitHub", "Drag to turn, tap a light to read it"]
    : route.place === "about" && stack.length > 0 ? far !== null ? Array(2).fill(!far ? "Pull further" : shown.out ? "Let go to drop the logos" : "Let go")
      : shown.out ? ["Point at a logo to see where I used it, or pull again to let them fall", "Tap a logo to see where I used it, or pull again"] : ["Pull the card down and let go", "Pull the card down and let go"]
    : route.place === "contact" && scene?.ways ? Array(2).fill("Every letter you write is a light in my hand")
    : unit && shot ? ["Point to see the photo, click to open it", "Slide over it to see the photo, tap to open it"] : null;

  return (
    <div ref={root} className="sg" data-state={state} data-place={route.place} data-unit={unit ? "" : undefined} data-inside={inside || undefined} onWheel={(e) => { const at = e.target as Element, text = at.closest(".sg-words"); if (!at.closest("dialog") && !(text && text.scrollHeight > text.clientHeight + 2)) onWheel(e); }}>
      {/* an element only where scripts are off, which signal.css looks for */}
      <noscript><i /></noscript>
      <a href="#words" className="sg-skip" onClick={(e) => { e.preventDefault(); words.current?.focus(); }}>Skip to the content</a>
      <canvas ref={canvas} aria-hidden className="sg-canvas" />

      {drawn && opened && inside && scene === opened.core.scene && (
        <CoreOverlay
          key={opened.unit} ref={overlay} stage={stage} core={opened.core} files={opened.files} repo={opened.repo?.repo ?? null} label="The files and commits of this project." hold={{ ...hold, onLift: (at) => { found.current = true; setLifted(at); } }}
          layers={opened.layers.map((l) => ({ name: l.name, count: opened.repo ? l.files.length : null }))} onApart={(by) => setApart((a) => Math.max(0, Math.min(1, a + by)))}
        />
      )}
      {drawn && trying && page && scene.like === page.scene.like && <BenchOverlay ref={overlay} stage={stage} bench={page} caret={caret} onPick={(part, index) => edit(fields.current, draft, part, index)} />}
      {drawn && field && scene === field.scene && <FieldOverlay ref={overlay} stage={stage} field={field} open={calendar === "open"} />}
      {drawn && route.place === "projects" && store && scene === store.scene && <VaultOverlay ref={overlay} stage={stage} vault={store} names={names} covers={fronts} busy={!atVault} onTouch={setTouched} onOpen={(at) => go({ place: "projects", unit: units[at].id })} />}
      {drawn && atBank && bank && scene === bank.scene && <LockersOverlay ref={overlay} stage={stage} lockers={bank} photo={config?.avatar_url || null} onTouch={(at) => setTouched(at === null ? null : at + first)} onOpen={(at, open) => openDoor(at + first, open)} onNext={nextDoor} onTip={setTip} />}
      {drawn && atStreet && road && scene === road.scene && (
        <StreetOverlay
          key={scene.key} ref={overlay} stage={stage} street={road} photos={awards.slice(from_, from_ + LONG).map((a, i) => (road.boards[i]?.photo ? a.image_url || null : null))} onAt={setAt}
          onPick={(board) => { const a = awards[from_ + board]; if (road.walk.stop === board && road.boards[board].photo && a.image_url) setInspecting({ title: a.title, shots: [{ url: a.image_url, label: a.date, group: "Screens" }], at: 0 }); else walkTo(from_ + board); }}
        />
      )}
      {drawn && route.place === "about" && badge && scene === badge.scene && (
        <PassOverlay
          key={scene.key} ref={overlay} stage={stage} made={badge} photos={[config?.avatar_url, config?.hover_avatar_url].filter((url, i, all): url is string => !!url && all.indexOf(url) === i)}
          name={name} line={stage.stacked || stage.free.h < 520 ? null : onCard(config?.about_me)} stack={stack} shown={shown} uses={(tech, links) => <Uses tech={tech} units={units} links={links} onGo={go} />} onShown={setShown} onFar={setFar}
        />
      )}
      {drawn && scene.key.startsWith("hand ") && <TurnOverlay stage={stage} label={`${name} holding up an open hand. Every letter written in the form is a light in it.`} />}
      {drawn && !field && photo && scene.plane && scene.key.endsWith(photo) && (
        <PhotoOverlay
          key={photo} ref={overlay} stage={stage} src={photo} alt={unit ? `${unit.title}, ${shot?.label}` : name}
          onOpen={unit && shot ? () => setInspecting({ title: unit.title, shots, at: view.shot }) : undefined}
        />
      )}

      <Bar ref={bar} name={name} places={places} at={all ? undefined : route.place} onGo={all ? undefined : go} />

      <main ref={words} id="words" className="sg-words" tabIndex={-1} aria-label={all ? undefined : label} data-lenis-prevent>
        {/* the form is always there: what was written, and what became of it, are still in it when one comes back */}
        {places.filter((p) => all || p.place === route.place || p.place === "contact").map((p) => (
          <div key={p.place === "contact" ? p.place : p.place + (all ? "" : route.unit ?? "")} id={all ? p.anchor : undefined} hidden={!all && p.place !== route.place} className="sg-place">{panel[p.place]}</div>
        ))}
      </main>
      {hint && !all && <p className="sg-hint" aria-hidden><span>{hint[0]}</span><span>{hint[1]}</span></p>}
      {inspecting && <Inspector {...inspecting} onStep={(at) => setInspecting((i) => i && { ...i, at })} onClose={() => setInspecting(null)} />}
    </div>
  );
}
