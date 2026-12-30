/* What counts as evidence. Pure rules, shared by the server that reads GitHub and the page that draws it. */

/** Short commit id, day since 1970 in Philippine time, and whether the owner of this site made it. */
export type Commit = [sha: string, day: number, mine: 0 | 1];
export type SourceFile = [path: string, bytes: number];

export type RepoHistory = {
  /** As GitHub spells it: owner/name. */
  repo: string;
  /** Oldest first. */
  commits: Commit[];
  /** There are more commits than were read, so no share may be stated. */
  partial: boolean;
  /** The day it was read from GitHub, YYYY-MM-DD. */
  asOf: string;
};
export type RepoFiles = {
  repo: string;
  files: SourceFile[];
  /** Every file in the repository, also the ones left out of the picture. */
  total: number;
  asOf: string;
};

export type Repo = { name: string; description: string; url: string; stars: number; language: string | null; pushedAt: string };

/** owner/name in lower case for a link to a GitHub repository, otherwise null. */
export function repoOf(url: string | null | undefined): string | null {
  const m = url?.trim().match(/^https?:\/\/(?:www\.)?github\.com\/([a-z\d](?:[a-z\d-]*))\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i);
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null;
}

const DAY = 86_400_000, PHILIPPINES = 8 * 3_600_000;
export const dayOf = (iso: string) => Math.floor((Date.parse(iso) + PHILIPPINES) / DAY);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dateOf(day: number): string {
  const d = new Date(day * DAY);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function monthsOf(first: number, last: number): string {
  const name = (day: number) => { const d = new Date(day * DAY); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  return name(first) === name(last) ? name(first) : `${name(first)} to ${name(last)}`;
}

type RawCommit = { sha: string; author: { login?: string } | null; commit: { author: { date: string } | null } };

/** A commit is the owner's only when GitHub itself ties it to their account. */
export function historyOf(raw: RawCommit[], login: string): Commit[] {
  return raw
    .filter((c) => c.commit.author && !Number.isNaN(Date.parse(c.commit.author.date)))
    .map((c): [Commit, number] => [[c.sha.slice(0, 7), dayOf(c.commit.author!.date), c.author?.login?.toLowerCase() === login.toLowerCase() ? 1 : 0], Date.parse(c.commit.author!.date)])
    .sort((a, b) => a[1] - b[1])
    .map(([c]) => c);
}

export type RawRepo = { name: string; description: string | null; html_url: string; stargazers_count: number; language: string | null; pushed_at: string; fork: boolean };
const MOST_REPOS = 4;

/** Original public repositories that other people have starred, most starred first. */
export function starredOf(raw: RawRepo[]): Repo[] {
  return raw
    .filter((r) => !r.fork && r.description && r.stargazers_count > 0)
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, MOST_REPOS)
    .map((r) => ({ name: r.name, description: r.description ?? "", url: r.html_url, stars: r.stargazers_count, language: r.language, pushedAt: r.pushed_at }));
}

/* Left out: what a person did not write (libraries, builds, uploads) and what is not source (pictures, documents, archives). */
const FOLDERS = /(^|\/)(node_modules|vendor|dist|build|out|target|coverage|uploads?|storage|tmp|temp|nbproject|\.[^/]+)\//i;
const KINDS = /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|mp[34]|wav|ogg|webm|woff2?|ttf|otf|eot|pdf|docx?|xlsx?|pptx?|csv|geojson|zip|rar|7z|jar|phar|class|jasper|pbf|map|lock|exe|dll|so|bin|onnx|pt|pkl|sqlite|db)$/i;
const NAMES = /(^|\/)(package-lock\.json|LICENSE(\.\w+)?|\.[^/]+)$|\.min\.|(^|\/)(bootstrap|jquery|swiper|apexcharts|alpine|chart|animate|font-?awesome|sweetalert2?|select2|datatables)[\w.-]*\.(css|js)$/i;

export const isSource = (path: string) => !FOLDERS.test(path) && !KINDS.test(path) && !NAMES.test(path);

export function sourceFiles(tree: { path: string; type: string; size?: number }[]): SourceFile[] {
  return tree.filter((f) => f.type === "blob" && isSource(f.path)).map((f): SourceFile => [f.path, f.size ?? 0]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

const LANGUAGES = new Map(Object.entries({
  php: "PHP", js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", jsx: "JavaScript", ts: "TypeScript", tsx: "TypeScript", css: "CSS", scss: "CSS", html: "HTML", sql: "SQL",
  py: "Python", java: "Java", dart: "Dart", kt: "Kotlin", go: "Go", rs: "Rust", cs: "C#", c: "C", cpp: "C++", sh: "Shell", ps1: "Shell", bat: "Shell",
  json: "Config", yml: "Config", yaml: "Config", toml: "Config", xml: "Config", ini: "Config", conf: "Config", md: "Text", txt: "Text", jrxml: "Reports", form: "Forms"
}));
export function languageOf(path: string): string {
  if (/\.blade\.php$/i.test(path)) return "Blade";
  return LANGUAGES.get(path.match(/\.([a-z\d]+)$/i)?.[1].toLowerCase() ?? "") ?? "Other";
}

/** The languages of a project with the number of files in each, most first. */
export function languagesOf(files: SourceFile[]): { name: string; files: number[] }[] {
  const found = new Map<string, number[]>();
  files.forEach(([path], i) => { const name = languageOf(path); found.set(name, [...(found.get(name) ?? []), i]); });
  return [...found].map(([name, list]) => ({ name, files: list })).sort((a, b) => b.files.length - a.files.length || a.name.localeCompare(b.name));
}

/** What a project is mostly written in: every language with at least a quarter of its files. */
export const mainLanguages = (files: SourceFile[]): string[] => languagesOf(files).filter((l) => l.files.length * 4 >= files.length).map((l) => l.name);

export type FileLayer = { name: string; /** Places in the file list, in path order. */ files: number[] };
const MOST_LAYERS = 7;

/**
 * The folders of a project as layers, biggest first. A folder that holds most of the project is opened
 * into its own folders, and what does not fit is put together, so every file is in exactly one layer.
 */
export function layersOf(files: SourceFile[]): FileLayer[] {
  let layers = [...group(files.map((_, i) => i), files, "")];
  while (layers.length < 5) {
    const big = layers.reduce((a, b) => (b.files.length > a.files.length ? b : a), layers[0]);
    if (!big || big.name === "" || big.files.length < 8 || big.files.length < files.length * 0.4) break;
    const parts = group(big.files, files, big.name);
    if (parts.length < 2 || layers.length - 1 + parts.length > 12) break;
    layers = [...layers.filter((l) => l !== big), ...parts];
  }
  layers.sort((a, b) => b.files.length - a.files.length || a.name.localeCompare(b.name));
  const named = layers.map((l) => ({ ...l, name: l.name || "root" }));
  if (named.length <= MOST_LAYERS) return named;
  const rest = named.slice(MOST_LAYERS - 1);
  return [...named.slice(0, MOST_LAYERS - 1), { name: `${rest.length} small folders`, files: rest.flatMap((l) => l.files).sort((a, b) => a - b) }];
}
/** Splits files by the next folder below `base`. Files that lie directly in it keep its name. */
function group(list: number[], files: SourceFile[], base: string): FileLayer[] {
  const found = new Map<string, number[]>();
  for (const i of list) {
    const rest = base ? files[i][0].slice(base.length + 1) : files[i][0], cut = rest.indexOf("/");
    const name = cut < 0 ? base : (base ? `${base}/` : "") + rest.slice(0, cut);
    found.set(name, [...(found.get(name) ?? []), i]);
  }
  return [...found].map(([name, l]) => ({ name, files: l }));
}

export type Share = { mine: number; total: number };
/** A few commits only say who uploaded the work, not who did it. */
const ENOUGH = 10;
/** How much of a project is the owner's, or null when it cannot be stated. */
export function shareOf(h: RepoHistory | null | undefined): Share | null {
  if (!h || h.partial || h.commits.length < ENOUGH) return null;
  return { mine: h.commits.filter((c) => c[2]).length, total: h.commits.length };
}

/** Commits in even steps of time: one step a day for a short project, longer steps for a long one. */
export function binsOf(commits: Commit[], most = 96): { days: number; bins: Commit[][] } {
  if (commits.length === 0) return { days: 1, bins: [] };
  const first = commits[0][1], last = commits.reduce((d, c) => Math.max(d, c[1]), first), days = Math.ceil((last - first + 1) / most);
  const bins: Commit[][] = Array.from({ length: Math.floor((last - first) / days) + 1 }, () => []);
  for (const c of commits) bins[Math.max(0, Math.floor((c[1] - first) / days))].push(c);
  return { days, bins };
}

export type Tally = { day: number; total: number; mine: number };
/** How far the work had come at the end of each of those steps: the day, and how many commits there were by then. */
export function talliesOf(commits: Commit[]): Tally[] {
  const { days, bins } = binsOf(commits);
  let total = 0, mine = 0;
  return bins.map((bin, b) => {
    total += bin.length;
    mine += bin.filter((c) => c[2]).length;
    return { day: Math.min(commits[0][1] + (b + 1) * days, commits.at(-1)![1] + 1) - 1, total, mine };
  });
}

/** The same in words. Whose they are is only said where the numbers can carry it. */
export const tallyLine = (t: Tally, whose: boolean) => `${t.total} commit${t.total === 1 ? "" : "s"}${whose ? `, ${t.mine} mine` : ""}`;

export const bytesOf = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export type Dated = { commit: Commit; repo: string };
export type CalendarPage = { month: string; /** Weekday of the 1st, Sunday is 0. */ lead: number; days: number; /** Its first commit in the list. */ from: number };
export type Calendar = { commits: Dated[]; /** For each commit: its page, weekday and week, and how many stand below it on that day. */ places: { page: number; column: number; row: number; below: number }[]; pages: CalendarPage[] };

/** All commits of all repositories, oldest first, each on its own date. Months without work have no page. */
export function calendarOf(histories: RepoHistory[]): Calendar {
  const commits = histories.flatMap((h) => h.commits.map((commit): Dated => ({ commit, repo: h.repo }))).sort((a, b) => a.commit[1] - b.commit[1]);
  const pages: CalendarPage[] = [], places: Calendar["places"] = [], stacks = new Map<number, number>();
  commits.forEach(({ commit: [, day] }, i) => {
    const d = new Date(day * DAY), date = d.getUTCDate(), month = monthsOf(day, day), lead = (((day - date + 1 + 4) % 7) + 7) % 7;
    if (pages.at(-1)?.month !== month) pages.push({ month, lead, days: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(), from: i });
    const cell = lead + date - 1, below = stacks.get(day) ?? 0;
    stacks.set(day, below + 1);
    places.push({ page: pages.length - 1, column: cell % 7, row: Math.floor(cell / 7), below });
  });
  return { commits, places, pages };
}
