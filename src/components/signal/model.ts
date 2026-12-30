import { repoOf } from "@/lib/evidence-rules";
import type { Repo } from "@/lib/github";
import type { AcademicYear, PortfolioData, Project } from "@/lib/types";

/* ── Places ───────────────────────────────────────────────────────── */

export type Place = "about" | "projects" | "experience" | "achievements" | "contact";
export type Route = { place: Place; unit: string | null };

/** `anchor` is what other pages and old links already use. */
export const PLACES: { place: Place; label: string; anchor: string }[] = [
  { place: "about", label: "About", anchor: "home" },
  { place: "projects", label: "Projects", anchor: "projects" },
  { place: "experience", label: "Experience", anchor: "experience" },
  { place: "achievements", label: "Achievements", anchor: "achievements" },
  { place: "contact", label: "Contact", anchor: "contact" }
];
const OLD = new Map<string, Place>([["about", "about"], ["craft", "about"], ["open-source", "projects"]]);
export const HOME: Route = { place: "about", unit: null };

export const hashOf = ({ place, unit }: Route) => (unit ? `#work/${encodeURIComponent(unit)}` : `#${PLACES.find((p) => p.place === place)!.anchor}`);

export function routeOf(hash: string, units: Unit[]): Route {
  const at = hash.replace(/^#/, "");
  if (at.startsWith("work/")) {
    const id = safely(at.slice(5));
    return units.some((u) => u.id === id) ? { place: "projects", unit: id } : { place: "projects", unit: null };
  }
  const place = PLACES.find((p) => p.anchor === at)?.place ?? OLD.get(at);
  return place ? { place, unit: null } : HOME;
}
const safely = (text: string) => { try { return decodeURIComponent(text); } catch { return text; } };

/* ── Projects ─────────────────────────────────────────────────────── */

const YEARS: AcademicYear[] = ["First Year", "Second Year", "Third Year", "Fourth Year"];

/** First year to fourth, oldest first within a year. A year the site does not know goes last. */
export function byYear(projects: Project[]): Project[] {
  const year = (p: Project) => (YEARS.indexOf(p.academic_year) + YEARS.length + 1) % (YEARS.length + 1);
  return [...projects].sort((a, b) => year(a) - year(b) || a.created_at.localeCompare(b.created_at));
}

export type MediaGroup = "Screens" | "Team";
export type Media = { url: string; label: string; group: MediaGroup };

/** Every photo of a project once, in CMS order, split into screens and people. */
export function mediaOf(project: Project): Media[] {
  const out: Media[] = [];
  const add = (url: string | null | undefined, label: string, group: MediaGroup) => {
    if (url && !out.some((m) => m.url === url)) out.push({ url, label, group });
  };
  add(project.image_url, "Cover", "Screens");
  (project.gallery_urls ?? []).forEach((url, i) => add(url, `Screen ${i + 1}`, "Screens"));
  add(project.team_photo_url, "Team photo", "Team");
  (project.team_photo_urls ?? []).forEach((url, i) => add(url, `Team photo ${i + 1}`, "Team"));
  (project.contributors_data ?? []).forEach((person) => add(person.image_url, person.name || "Contributor", "Team"));
  (project.contributors_urls ?? []).forEach((url, i) => add(url, `Contributor ${i + 1}`, "Team"));
  return out;
}

/** The people of a project in words: the caption of the team photo, then everybody who is named without a photo, each once. */
export function teamOf(project: Project): string | null {
  const plain = (text: string) => ` ${text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(" ")} `;
  return (project.contributors_data ?? []).filter((person) => !person.image_url && person.name?.trim())
    .reduce((team, { name }) => (plain(team).includes(plain(name)) ? team : [team, name.trim()].filter(Boolean).join(", ")), project.team_photo_names?.trim() ?? "") || null;
}

/** Where the owner is among the people of a project, so a visitor does not take a teammate for the owner. The first photo when there is none of the owner. */
export function ownPhoto(people: Media[], owner: string): number {
  const words = owner.toLowerCase().split(/\s+/).filter(Boolean);
  return Math.max(0, people.findIndex((m) => { const label = m.label.toLowerCase().split(/\s+/); return words.length > 0 && words.every((w) => label.includes(w)); }));
}

/** The places that have something to show. */
export const placesOf = (data: Pick<PortfolioData, "projects" | "experiences" | "achievements">, repos: Repo[]) =>
  PLACES.filter((p) => (p.place === "projects" ? data.projects.length + repos.length : p.place === "experience" ? data.experiences.length : p.place === "achievements" ? data.achievements.length : 1) > 0);

/** One thing in the vault: a project from the CMS, or a repository of the owner that other people starred. */
export type Unit = {
  id: string;
  title: string;
  /** Its year, or "Open source". */
  ring: string;
  text: string | null;
  tech: string[];
  url: string | null;
  /** owner/name when it is on GitHub. */
  repo: string | null;
  media: Media[];
  team: string | null;
  caseStudy: string | null;
};
export const OPEN_SOURCE = "Open source";
/** The repository whose checks run on this page. */
export const BENCH = "adjureee/mcp-bench";

export function unitsOf(projects: Project[], repos: Repo[]): Unit[] {
  const own = byYear(projects).map((p): Unit => ({
    id: p.id, title: p.title, ring: p.academic_year, text: p.description, tech: [...new Set(p.tech_stack.filter((t) => t.trim()).map((t) => techOf(t).name))],
    url: p.project_url, repo: repoOf(p.project_url), media: mediaOf(p), team: teamOf(p), caseStudy: `/project/${p.id}`
  }));
  const open = repos.filter((r) => !own.some((u) => u.repo && u.repo === repoOf(r.url))).map((r): Unit => ({
    id: r.name, title: r.name, ring: OPEN_SOURCE, text: r.description, tech: r.language ? [r.language] : [], url: r.url, repo: repoOf(r.url), media: [], team: null, caseStudy: null
  }));
  return [...own, ...open];
}

/** What a project link really is, so a repository is never called a live site. */
export const linkLabel = (url: string) => (/^https?:\/\/(www\.)?(github|gitlab|bitbucket)\.(com|org)\//i.test(url) ? "Source code" : "Live site");

/** A line stored in capitals, in the case the rest of the page uses. */
export const calm = (raw: string) => (raw === raw.toUpperCase() ? raw.charAt(0) + raw.slice(1).toLowerCase() : raw);

/* ── Technologies ─────────────────────────────────────────────────── */

export type Layer = "Interface" | "Application" | "Data" | "Tools" | "Other";
const LAYERS: Layer[] = ["Interface", "Application", "Data", "Tools", "Other"];

const KNOWN = new Map(Object.entries<[name: string, layer: Layer]>({
  html: ["HTML5", "Interface"], html5: ["HTML5", "Interface"], css: ["CSS3", "Interface"], css3: ["CSS3", "Interface"],
  javascript: ["JavaScript", "Interface"], js: ["JavaScript", "Interface"], typescript: ["TypeScript", "Interface"], ts: ["TypeScript", "Interface"],
  react: ["React", "Interface"], reactjs: ["React", "Interface"], nextjs: ["Next.js", "Interface"], next: ["Next.js", "Interface"],
  tailwind: ["Tailwind CSS", "Interface"], tailwindcss: ["Tailwind CSS", "Interface"], bootstrap: ["Bootstrap", "Interface"],
  framermotion: ["Framer Motion", "Interface"], gsap: ["GSAP", "Interface"], vue: ["Vue", "Interface"], flutter: ["Flutter", "Interface"],
  php: ["PHP", "Application"], laravel: ["Laravel", "Application"], node: ["Node.js", "Application"], nodejs: ["Node.js", "Application"], express: ["Express", "Application"],
  java: ["Java", "Application"], python: ["Python", "Application"], django: ["Django", "Application"], fastapi: ["FastAPI", "Application"], dart: ["Dart", "Application"],
  c: ["C", "Application"], cpp: ["C++", "Application"], csharp: ["C#", "Application"], apache: ["Apache", "Application"], nginx: ["Nginx", "Application"],
  mysql: ["MySQL", "Data"], postgresql: ["PostgreSQL", "Data"], postgres: ["PostgreSQL", "Data"], supabase: ["Supabase", "Data"], firebase: ["Firebase", "Data"], mongodb: ["MongoDB", "Data"], sqlite: ["SQLite", "Data"],
  git: ["Git", "Tools"], figma: ["Figma", "Tools"], postcss: ["PostCSS", "Tools"], vite: ["Vite", "Tools"], docker: ["Docker", "Tools"]
}));
const keyOf = (tech: string) => tech.toLowerCase().replace(/\+\+/g, "pp").replace(/#/g, "sharp").replace(/[^a-z\d]/g, "");

export function techOf(raw: string): { name: string; layer: Layer } {
  const [name, layer] = KNOWN.get(keyOf(raw)) ?? [raw.trim(), "Other" as Layer];
  return { name, layer };
}

/** The layers a project is known to have, for one without a repository. Nothing is added that the CMS does not list. */
export function partsOf(tech: string[]): { name: string; parts: string[] }[] {
  const known = tech.map(techOf);
  return LAYERS.map((layer) => ({ name: layer === "Other" ? "Also used" : layer, parts: known.filter((t) => t.layer === layer).map((t) => t.name) })).filter((l) => l.parts.length > 0);
}

/** `units` are the places of the projects that use it, `here` whether this site does. */
export type Tech = { name: string; units: number[]; here: boolean };

/**
 * Every technology with the projects that use it, the most used first: what the CMS lists, what a repository is mostly
 * written in, and what this site is made with. Different spellings of a known name count as one.
 */
export function stackOf(units: Unit[], languages: Record<string, string[]>, madeWith: string[]): Tech[] {
  const found = new Map<string, Tech>();
  const at = (raw: string) => { const { name } = techOf(raw), key = keyOf(name) || name.toLowerCase(); if (!found.has(key)) found.set(key, { name, units: [], here: false }); return found.get(key)!; };
  units.forEach((unit, i) => {
    /* a repository also holds kinds of files that are no technology by themselves */
    const written = (unit.repo && languages[unit.repo]) || [];
    for (const raw of [...unit.tech, ...written.filter((name) => KNOWN.has(keyOf(name)))]) { const tech = at(raw); if (!tech.units.includes(i)) tech.units.push(i); }
  });
  madeWith.forEach((raw) => { at(raw).here = true; });
  const uses = (t: Tech) => t.units.length + Number(t.here), layer = (t: Tech) => LAYERS.indexOf(techOf(t.name).layer);
  return [...found.values()].sort((a, b) => uses(b) - uses(a) || layer(a) - layer(b) || a.name.localeCompare(b.name));
}

/* ── Records ──────────────────────────────────────────────────────── */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Months since year 0 for the first date in the text, or null when there is none. */
export function monthOf(text: string): number | null {
  const m = text.toLowerCase().match(/(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(?:\d{1,2},?\s*)?)?((?:19|20)\d{2})/);
  return m ? Number(m[2]) * 12 + (m[1] ? MONTHS.indexOf(m[1]) : 0) : null;
}

/** What is still going on, then newest first, then undated records in CMS order. */
export function newestFirst<T>(records: T[], date: (r: T) => string, current: (r: T) => boolean = () => false): T[] {
  const when = (r: T) => (current(r) || /\b(present|current|now|ongoing)\b/i.test(date(r)) ? Infinity : monthOf(date(r)) ?? -1);
  return [...records].sort((a, b) => (when(a) === when(b) ? 0 : when(b) - when(a)));
}

/** The CMS stores one sentence over several lines; put each one back together. */
export function joinPoints(points: string[]): string[] {
  const out: string[] = [];
  for (const raw of points) {
    const text = raw.replace(/^\s*•\s*/, "").trim();
    if (!text) continue;
    if (out.length > 0 && /^[a-z]/.test(text)) out[out.length - 1] = `${out[out.length - 1].replace(/[,\s]+$/, "")}, ${text}`;
    else out.push(text);
  }
  return out;
}

/** A picture of the CMS as a small copy from our own image route, `wide` points wide. Only for pictures that the route may read. */
export const small = (url: string, wide: 640 | 1080) => (url.startsWith("https://res.cloudinary.com/") ? `/_next/image?url=${encodeURIComponent(url)}&w=${wide}&q=75` : url);

/** Where a file can be read on GitHub. */
export const sourceOf = (repo: string, path: string) => `https://github.com/${repo}/blob/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`;
