import "server-only";

import { starredOf, type Repo } from "@/lib/evidence-rules";
import saved from "@/data/evidence.json";

export type { Repo };

function getUsername(profileUrl: string | null | undefined): string | null {
  return profileUrl?.match(/^https?:\/\/(?:www\.)?github\.com\/([a-z\d-]+)\/?$/i)?.[1] ?? null;
}

/**
 * Original public repositories that other people have starred, most starred first.
 * When GitHub does not answer, the saved list keeps those projects on the page.
 */
export async function getStarredRepos(profileUrl: string | null | undefined): Promise<Repo[]> {
  const username = getUsername(profileUrl);
  if (!username) return [];

  try {
    const response = await fetch(`https://api.github.com/users/${username}/repos?per_page=100&sort=pushed`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`GitHub responded with ${response.status}`);

    return starredOf(await response.json());
  } catch (error) {
    console.error("Could not load GitHub repositories:", error);
    const own = `https://github.com/${username}/`.toLowerCase();
    return saved.repos.filter((repo) => repo.url.toLowerCase().startsWith(own));
  }
}
