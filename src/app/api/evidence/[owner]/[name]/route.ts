import { NextResponse } from "next/server";
import { getPortfolioData } from "@/lib/data";
import { getFiles, linkedRepos } from "@/lib/evidence";
import { getStarredRepos } from "@/lib/github";

/** The file list of one repository that this site links to, for the picture of an opened project. */
export async function GET(_: Request, { params }: { params: Promise<{ owner: string; name: string }> }) {
  const { owner, name } = await params, repo = `${owner}/${name}`.toLowerCase();
  const data = await getPortfolioData();
  if (!linkedRepos(data, await getStarredRepos(data.contacts?.github_url)).includes(repo)) return NextResponse.json({ error: "Unknown repository" }, { status: 404 });
  const files = await getFiles(repo);
  if (!files) return NextResponse.json({ error: "GitHub is not answering" }, { status: 503 });
  return NextResponse.json(files, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } });
}
