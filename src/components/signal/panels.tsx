"use client";

import Link from "next/link";
import { Fragment, useState, type ComponentProps, type ReactNode } from "react";
import { ContactForm } from "@/components/public/contact-form";
import { bytesOf, dateOf, monthsOf, shareOf, tallyLine, type FileLayer, type RepoHistory, type SourceFile } from "@/lib/evidence-rules";
import type { ContactSettings, Experience as Job, PortfolioData, SiteConfig } from "@/lib/types";
import { calm, hashOf, joinPoints, linkLabel, newestFirst, ownPhoto, sourceOf, type MediaGroup, type Route, type Tech, type Unit } from "./model";
import type { Hold, Shown } from "./overlay";

/** The way an opened project is looked at. */
export type View = { side: "Try it" | "Inside" | MediaGroup; shot: number };
/** What the text points at in the picture: some files, or all commits of the owner. */
export type Pointed = { kind: 1; ids: number[] } | { kind: 2 } | null;

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

/** The name of a file, which goes on in the next line only where a word in it ends. */
export const Path = ({ text }: { text: string }) => <>{text.split(/(?<=[a-z\d])(?=[A-Z])|(?<=[/._-])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}</>;

const linksOf = (contacts: ContactSettings | null) => [["GitHub", contacts?.github_url], ["LinkedIn", contacts?.linkedin_url], ["Facebook", contacts?.facebook_url], ["Résumé", contacts?.resume_url]].filter((l): l is [string, string] => Boolean(l[1]));

export function Links({ contacts }: { contacts: ContactSettings | null }) {
  const links = linksOf(contacts);
  return links.length > 0 && <p className="sg-links">{links.map(([label, url]) => <Out key={label} href={url}>{label}</Out>)}</p>;
}

/** A real photo, for the page without the picture. */
const Photo = ({ url, alt }: { url: string; alt: string }) => (
  /* the CMS file itself, and only when it comes near the screen */
  // eslint-disable-next-line @next/next/no-img-element
  <img className="sg-photo" src={url} alt={alt} loading="lazy" decoding="async" />
);

/** An entry that goes to another place on this page. Without `onGo` it is an ordinary link. */
export function Go({ to, onGo, className, children, ...rest }: { to: Route; onGo?: (to: Route) => void; className?: string; children: ReactNode; onPointerEnter?: () => void; onPointerLeave?: () => void; onFocus?: () => void; onBlur?: () => void }) {
  return <a href={hashOf(to)} className={className} onClick={(e) => { if (!onGo || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onGo(to); }} {...rest}>{children}</a>;
}

/** "GitHub, 29 Dec 2026": where a number comes from and how old it is. */
const Source = ({ asOf }: { asOf: string }) => <cite>GitHub, {dateOf(Date.parse(asOf) / 86_400_000)}</cite>;

/** The commits of one project in a few words. Small numbers are given as they are, without a share. */
export function commitsLine(history: RepoHistory | undefined): string | null {
  if (!history || history.commits.length === 0) return null;
  const share = shareOf(history), n = history.commits.length;
  if (!share) return history.partial ? `More than ${n} commits` : `${n} ${n === 1 ? "commit" : "commits"}`;
  return share.mine === share.total ? `${n} commits, all mine` : `${share.mine} of ${share.total} commits are mine`;
}

/** What a row says beside a name: the share of the work when it can be stated, else what it is made with. The few commits of a small project stand in the project itself. */
export const rowLine = (unit: Unit, history: RepoHistory | undefined) => (shareOf(history) ? commitsLine(history) : unit.tech.slice(0, 3).join(", ") || commitsLine(history));

/** A line of the owner that is short enough to stand on their card. */
export const onCard = (line: string | null | undefined) => (line && line.trim().length <= 90 ? line.trim() : null);

/** The projects that use a technology, and this website when it does. */
export const Uses = ({ tech, units, links, onGo }: { tech: Tech; units: Unit[]; links: boolean; onGo?: (to: Route) => void }) => {
  const { length } = tech.units;
  return (
    <>
      {tech.units.map((at, i) => { const { id, title } = units[at]; return <Fragment key={id}>{i > 0 && ", "}{links ? <Go to={{ place: "projects", unit: id }} onGo={onGo}>{title}</Go> : title}</Fragment>; })}
      {tech.here && (length ? ", this website" : "This website")}
    </>
  );
};

/** Everything the projects are made with. With `onShown` it goes with the logos in the picture: a name brings out its logo and says where it is used. */
function Stack({ stack, units, shown, onShown, onGo }: { stack: Tech[]; units: Unit[]; shown: Shown; onShown?: (shown: Shown) => void; onGo?: (to: Route) => void }) {
  const [at, setAt] = useState<number | null>(null), tech = at === null ? undefined : stack[at];
  if (!onShown) return <ul className="sg-made">{stack.map((t) => <li key={t.name}><strong>{t.name}</strong> <Uses tech={t} units={units} links /></li>)}</ul>;
  const point = (i: number | null) => { if (!shown.held) onShown({ ...shown, at: i }); };
  return (
    <div className="sg-stack" role="group" aria-label="What the projects are made with">
      <p>
        {stack.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={at === i} data-on={shown.at === i || undefined} onClick={() => { const next = at === i ? null : i; setAt(next); onShown({ ...shown, at: next, held: false }); }} onPointerEnter={(e) => { if (e.pointerType === "mouse") point(i); }} onPointerLeave={() => point(at)} onFocus={() => point(i)} onBlur={() => point(at)}>{t.name}</button>
        ))}
      </p>
      <p aria-live="polite">{tech && <><strong>{tech.name}</strong>: <Uses tech={tech} units={units} links onGo={onGo} /></>}</p>
    </div>
  );
}

export function About({ config, contacts, name, histories, stack, units, shown, onShown, calendar, onCalendar, onGo }: {
  config: SiteConfig | null; contacts: ContactSettings | null; name: string; histories: Record<string, RepoHistory>;
  /** What the projects are made with, and what of it is out in the picture. */
  stack: Tech[]; units: Unit[]; shown: Shown; onShown?: (shown: Shown) => void;
  /** The calendar of all commits is open. */
  calendar: boolean; onCalendar?: () => void; onGo?: (to: Route) => void;
}) {
  const read = Object.values(histories).filter((h) => !h.partial), mine = read.reduce((n, h) => n + h.commits.filter((c) => c[2]).length, 0);
  const [first, ...rest] = name.split(/\s+/).length > 2 ? [name.split(/\s+/).slice(0, -1).join(" "), name.split(/\s+/).at(-1)!] : name.split(/\s+/);
  return (
    <>
      <h1>{first} <span>{rest.join(" ")}</span></h1>
      {!onGo && config?.avatar_url && <Photo url={config.avatar_url} alt={name} />}
      {config?.title && <p className="sg-lead">{calm(config.title)}</p>}
      {config?.hero_kicker && <p>{config.hero_kicker}</p>}
      {config?.about_me && <p className={onCard(config.about_me) ? "sg-dim sg-lent" : "sg-dim"}>{config.about_me}</p>}
      <p className="sg-actions">
        {units.length > 0 && <Go to={{ place: "projects", unit: null }} onGo={onGo} className="sg-button sg-main">See the projects</Go>}
        {onShown && stack.length > 0 && <button type="button" className="sg-button" aria-expanded={shown.out} onClick={() => onShown({ out: !shown.out, at: null, held: false })}>{shown.out ? "Put it away" : "Show my tech stack"}</button>}
      </p>
      {stack.length > 0 && (shown.out || !onShown) && <Stack stack={stack} units={units} shown={shown} onShown={onShown} onGo={onGo} />}
      <Links contacts={contacts} />
      {mine > 0 && <p className="sg-fact"><strong>{mine}</strong> {mine === 1 ? "commit" : "commits"} by me in the {read.length} public {read.length === 1 ? "repository" : "repositories"} shown here. {onCalendar && <><button type="button" aria-pressed={calendar} onClick={onCalendar}>{calendar ? "Back to the card" : "See each one on its date"}</button>. </>}<Source asOf={read.map((h) => h.asOf).sort()[0]} /></p>}
    </>
  );
}

export function Projects({ units, histories, onGo, at, onPreview }: { units: Unit[]; histories: Record<string, RepoHistory>; onGo?: (to: Route) => void; at: number | null; onPreview: (unit: number | null) => void }) {
  const rings = [...new Set(units.map((u) => u.ring))];
  return (
    <>
      <h2>Projects</h2>
      {rings.map((ring) => (
        <section key={ring} className="sg-ring">
          <h3>{ring}</h3>
          <ul className="sg-rows">
            {units.map((u, i) => u.ring === ring && (
              <li key={u.id} data-on={i === at || undefined}>
                <Go to={{ place: "projects", unit: u.id }} onGo={onGo} onPointerEnter={() => onPreview(i)} onPointerLeave={() => onPreview(null)} onFocus={() => onPreview(i)} onBlur={() => onPreview(null)}>
                  <strong>{u.title}</strong>
                  <span>{rowLine(u, u.repo ? histories[u.repo] : undefined)}</span>
                </Go>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {units.length === 0 && <p>Nothing here yet.</p>}
    </>
  );
}

/** One project in full, for the page without the picture. */
export function Plain({ unit, tool }: { unit: Unit; tool?: ReactNode }) {
  const cover = unit.media.find((m) => m.group === "Screens");
  return (
    <article id={hashOf({ place: "projects", unit: unit.id }).slice(1)} className="sg-record sg-plain">
      <h3>{unit.title}</h3>
      {cover && <Photo url={cover.url} alt={`${unit.title}, ${cover.label}`} />}
      {unit.text && <p>{unit.text}</p>}
      {unit.tech.length > 0 && <p className="sg-dim">{unit.tech.join(", ")}</p>}
      {unit.team && <p className="sg-dim">Team: {unit.team}</p>}
      <p className="sg-links">
        {unit.caseStudy && <a href={unit.caseStudy}>Read the case study</a>}
        {unit.url && <Out href={unit.url}>{linkLabel(unit.url)}</Out>}
      </p>
      {tool}
    </article>
  );
}

export type Inside = { repo: string; files: SourceFile[]; layers: FileLayer[]; languages: { name: string; files: number[]; colour: string }[]; shown: number; total: number; asOf: string } | null;

export function Work({ unit, owner, history, inside, waiting, view, apart, tool, hold, onView, onGo, onApart, onPoint, onOpen }: {
  unit: Unit; owner: string; history: RepoHistory | undefined; inside: Inside; waiting: boolean; view: View; apart: boolean; /** The project itself, when it can run here. */ tool?: ReactNode; /** What is taken in the hand in the picture. */ hold: Hold;
  onView: (view: View) => void; onGo: (to: Route) => void; onApart: () => void; onPoint: (what: Pointed) => void; onOpen: (shot: number) => void;
}) {
  const share = shareOf(history), days = history?.commits.map((c) => c[1]), dated = !!days && days.length > 1, { lifted, tallies } = hold, folder = lifted === null ? undefined : inside?.layers[lifted], at = hold.when ?? tallies.length - 1;
  const sides = (["Try it", "Inside", "Screens", "Team"] as const).filter((s) => s === "Inside" || (s === "Try it" && tool) || unit.media.some((m) => m.group === s) || (s === "Team" && unit.team));
  const shots = unit.media.filter((m) => m.group === view.side);
  const point = (what: Pointed) => ({ onPointerEnter: () => onPoint(what), onPointerLeave: () => onPoint(null), onFocus: () => onPoint(what), onBlur: () => onPoint(null) });
  return (
    <>
      <p className="sg-back"><Go to={{ place: "projects", unit: null }} onGo={onGo}>All projects</Go><span>{unit.ring}</span></p>
      <h2>{unit.title}</h2>
      {history && commitsLine(history) && (
        <p className="sg-fact">
          {share && share.mine < share.total
            ? <button type="button" {...point({ kind: 2 })}><strong>{share.mine}</strong> of the team&apos;s {share.total} commits are mine{dated && ","}</button>
            : <span>{commitsLine(history)}{dated && ","}</span>}
          {dated && <span> {monthsOf(Math.min(...days!), Math.max(...days!))}.</span>} <Source asOf={history.asOf} />
        </p>
      )}
      {unit.text && <p>{unit.text}</p>}
      {sides.length > 1 && (
        <div className="sg-tabs" role="group" aria-label="View">
          {sides.map((s) => <button key={s} type="button" aria-pressed={view.side === s} onClick={() => onView({ side: s, shot: s === "Team" ? ownPhoto(unit.media.filter((m) => m.group === s), owner) : 0 })}>{s}</button>)}
        </div>
      )}
      {view.side === "Try it" ? tool : view.side === "Inside" ? (
        <>
          {inside ? (
            <>
              <ul className="sg-keys" aria-label="Languages">
                {inside.languages.map((l) => <li key={l.name}><button type="button" {...point({ kind: 1, ids: l.files })}><i style={{ background: l.colour }} />{l.name}<b>{l.files.length}</b></button></li>)}
              </ul>
              <div className="sg-folders">
                <ul className="sg-keys" aria-label="Folders">
                  {inside.layers.map((l, i) => <li key={l.name}><button type="button" aria-expanded={lifted === i} onClick={() => hold.onLift(lifted === i ? null : i)} {...point(folder ? null : { kind: 1, ids: l.files })}>{l.name}<b>{l.files.length}</b></button></li>)}
                </ul>
                {folder && (
                  <ul className="sg-files" aria-label={`Files in ${folder.name}`}>
                    {folder.files.map((f) => {
                      const [path, bytes] = inside.files[f], name = path.startsWith(`${folder.name}/`) ? path.slice(folder.name.length + 1) : path;
                      return <li key={f}><a href={sourceOf(inside.repo, path)} target="_blank" rel="noopener noreferrer" {...point({ kind: 1, ids: [f] })}><Path text={name} /></a><span>{bytesOf(bytes)}</span></li>;
                    })}
                  </ul>
                )}
              </div>
              {tallies.length > 1 && (
                <div className="sg-time">
                  <p aria-hidden>By {dateOf(tallies[at].day)}: {tallyLine(tallies[at], hold.whose)}</p>
                  <input type="range" min={0} max={tallies.length - 1} value={at} aria-label="The commits by date" aria-valuetext={`By ${dateOf(tallies[at].day)}: ${tallyLine(tallies[at], hold.whose)}`} onChange={(e) => hold.onWhen(Number(e.target.value))} />
                </div>
              )}
              <p className="sg-actions"><button type="button" className="sg-button" aria-pressed={apart} onClick={onApart}>{apart ? "Put it together" : "Pull it apart"}</button></p>
              <p className="sg-dim">Each block is one file, taller for a bigger file, and each layer is a folder. The ring is every commit by date{share && share.mine < share.total ? ": mine are bright, the team's are dim" : ""}. {inside.shown} of {inside.total} files are drawn; libraries, uploads, pictures and build output are left out. <Source asOf={inside.asOf} /></p>
            </>
          ) : waiting ? <p className="sg-dim">Reading the files from GitHub.</p> : unit.tech.length > 0 && <p className="sg-dim">{unit.tech.join(", ")}</p>}
        </>
      ) : (
        <>
          {shots.length > 0 && (
            <ul className="sg-shots">
              {shots.map((m, i) => (
                <li key={m.url}>
                  <button type="button" aria-pressed={i === view.shot} onClick={() => (i === view.shot ? onOpen(i) : onView({ side: view.side, shot: i }))}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={`${unit.title}, ${m.label}`} loading="lazy" decoding="async" />
                    <span>{m.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {view.side === "Team" && unit.team && <p>{unit.team}</p>}
        </>
      )}
      <p className="sg-links">
        {unit.caseStudy && <Link href={unit.caseStudy}>Read the case study</Link>}
        {unit.url && <Out href={unit.url}>{linkLabel(unit.url)}</Out>}
      </p>
    </>
  );
}

/** The records in order, and for each the number of its first door. */
export type Records = { job: Job; points: string[]; from: number }[];
export function recordsOf(experiences: Job[]): Records {
  let from = 0;
  return newestFirst(experiences, (e) => e.date_range, (e) => Boolean(e.is_current)).map((job) => {
    const points = joinPoints(job.bullet_points ?? []), at = from;
    from += points.length;
    return { job, points, from: at };
  });
}

/** `open` is the door that is open, or -1. Without `onOpen` there are no doors, only text. */
export function Experience({ records, open, at, onOpen, onPoint }: { records: Records; open: number; at: number | null; onOpen?: (door: number) => void; onPoint: (door: number | null) => void }) {
  return (
    <>
      <h2>Experience</h2>
      {records.map(({ job, points, from }) => (
        <article key={job.id} className="sg-record">
          <h3>{job.title}</h3>
          <p className="sg-dim">{[job.company, job.location, job.date_range].filter(Boolean).join(", ")}</p>
          <ol className="sg-doors" data-live={onOpen ? "" : undefined}>
            {points.map((point, i) => (
              <li key={i} data-open={(onOpen && from + i === open) || undefined} data-on={(onOpen && from + i === at) || undefined}>
                {onOpen ? <button type="button" aria-expanded={from + i === open} onClick={() => onOpen(from + i)} onPointerEnter={() => onPoint(from + i)} onPointerLeave={() => onPoint(null)} onFocus={() => onPoint(from + i)} onBlur={() => onPoint(null)}>{point}</button> : point}
              </li>
            ))}
          </ol>
        </article>
      ))}
      {records.length === 0 && <p>Nothing here yet.</p>}
    </>
  );
}

/** `awards` are in order. `at` is the one whose board the visitor stands at, or -1. Without `onAt` there is no street, only text. */
export function Achievements({ awards, at, onAt }: { awards: PortfolioData["achievements"]; at: number; onAt?: (award: number) => void }) {
  return (
    <>
      <h2>Achievements</h2>
      {awards.map((a, i) => (
        <article key={a.id} className="sg-record" data-open={i === at || undefined} data-aside={(at >= 0 && i !== at) || undefined}>
          <h3>{onAt ? <button type="button" aria-pressed={i === at} onClick={() => onAt(i === at ? -1 : i)}>{a.title}</button> : a.title}</h3>
          {!onAt && a.image_url && <Photo url={a.image_url} alt={a.title} />}
          <p className="sg-dim">{a.date}</p>
          {a.description && <p>{a.description}</p>}
          {a.url && <p className="sg-links"><Out href={a.url}>Read about it</Out></p>}
        </article>
      ))}
      {awards.length === 0 && <p>Nothing here yet.</p>}
    </>
  );
}

export function Contact({ contacts, ...form }: { contacts: ContactSettings | null } & Pick<ComponentProps<typeof ContactForm>, "onSuccess" | "onLetters" | "onSending">) {
  return (
    <>
      <h2>Contact</h2>
      <ContactForm variant="signal" {...form} />
      <noscript><p>The form needs scripts, which are off in this browser.{linksOf(contacts).length > 0 && " These links work without them."}</p></noscript>
      <Links contacts={contacts} />
    </>
  );
}
