import "server-only";

import { unstable_cache } from "next/cache";
import type { Repo } from "@/lib/github";
import type { PortfolioData } from "@/lib/types";
import { historyOf, mainLanguages, repoOf, sourceFiles, type RepoFiles, type RepoHistory } from "@/lib/evidence-rules";
import saved from "@/data/evidence.json";
import site from "../../package.json";

const DAY = 60 * 60 * 24;
const MOST_PAGES = 10;
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

async function github(path: string) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: "application/vnd.github+json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`GitHub responded with ${response.status} for ${path}`);
  return response;
}

/* Only the finished result is cached. A failed read throws, so the last good result stays. */
const readHistory = unstable_cache(async (repo: string, login: string): Promise<RepoHistory> => {
  const raw = [];
  let more = true;
  for (let page = 1; more && page <= MOST_PAGES; page++) {
    const response = await github(`/repos/${repo}/commits?per_page=100&page=${page}`);
    raw.push(...(await response.json()));
    more = response.headers.get("link")?.includes('rel="next"') ?? false;
  }
  return { repo, commits: historyOf(raw, login), partial: more, asOf: today() };
}, ["evidence-history-1"], { revalidate: DAY });

const readFiles = unstable_cache(async (repo: string): Promise<RepoFiles> => {
  const tree = await (await github(`/repos/${repo}/git/trees/HEAD?recursive=1`)).json();
  if (tree.truncated) throw new Error(`The file list of ${repo} is too long`);
  return { repo, files: sourceFiles(tree.tree), total: tree.tree.filter((f: { type: string }) => f.type === "blob").length, asOf: today() };
}, ["evidence-files-1"], { revalidate: DAY });

const kept = saved as unknown as { histories: RepoHistory[]; files: RepoFiles[] };

/** The repositories this site itself links to. Nothing else is ever read. */
export function linkedRepos({ projects }: Pick<PortfolioData, "projects">, repos: Repo[]): string[] {
  return [...new Set([...projects.map((p) => repoOf(p.project_url)), ...repos.map((r) => repoOf(r.url))].filter((r): r is string => r !== null))];
}

/** Commit histories by repository. One that cannot be read now comes from the saved copy, or is left out. */
export async function getHistories(data: PortfolioData, repos: Repo[]): Promise<Record<string, RepoHistory>> {
  const login = data.contacts?.github_url?.match(/github\.com\/([a-z\d-]+)/i)?.[1];
  if (!login) return {};
  const found = await Promise.all(linkedRepos(data, repos).map(async (repo) => {
    try {
      return [repo, await readHistory(repo, login)] as const;
    } catch (error) {
      console.error("Could not read a commit history:", error);
      return [repo, kept.histories.find((h) => h.repo === repo)] as const;
    }
  }));
  return Object.fromEntries(found.filter((f): f is [string, RepoHistory] => Boolean(f[1])));
}

/** What each repository is mostly written in. One whose files cannot be read is left out. */
export async function getLanguages(data: PortfolioData, repos: Repo[]): Promise<Record<string, string[]>> {
  const found = await Promise.all(linkedRepos(data, repos).map(async (repo) => [repo, mainLanguages((await getFiles(repo))?.files ?? [])] as const));
  return Object.fromEntries(found.filter(([, names]) => names.length > 0));
}

const PACKAGES = { react: "React", next: "Next.js", "@supabase/supabase-js": "Supabase", typescript: "TypeScript", tailwindcss: "Tailwind CSS" };
/** The technologies this site is made with, as far as its own list of packages has them. */
export const siteStack = Object.entries(PACKAGES).filter(([name]) => name in site.dependencies || name in site.devDependencies).map(([, tech]) => tech);

export async function getFiles(repo: string): Promise<RepoFiles | null> {
  try {
    return await readFiles(repo);
  } catch (error) {
    console.error("Could not read a file list:", error);
    return kept.files.find((f) => f.repo === repo) ?? null;
  }
}
