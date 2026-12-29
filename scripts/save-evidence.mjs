// Saves today's list of starred repositories, commit histories and file lists, used when GitHub does not answer.
// node scripts/save-evidence.mjs <login> <owner/name> [owner/name ...]
import { writeFileSync } from "node:fs";
import { historyOf, sourceFiles, starredOf } from "../src/lib/evidence-rules.ts";

const [login, ...repos] = process.argv.slice(2);
const read = async (path) => {
  const r = await fetch(`https://api.github.com${path}`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`${r.status} for ${path}, ${r.headers.get("x-ratelimit-remaining")} requests left`);
  return r;
};
const asOf = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), histories = [], files = [];
for (const name of repos) {
  const repo = name.toLowerCase(), raw = [];
  let more = true;
  for (let page = 1; more && page <= 10; page++) {
    const r = await read(`/repos/${repo}/commits?per_page=100&page=${page}`);
    raw.push(...(await r.json()));
    more = r.headers.get("link")?.includes('rel="next"') ?? false;
  }
  histories.push({ repo, commits: historyOf(raw, login), partial: more, asOf });
  const { tree } = await (await read(`/repos/${repo}/git/trees/HEAD?recursive=1`)).json();
  files.push({ repo, files: sourceFiles(tree), total: tree.filter((f) => f.type === "blob").length, asOf });
  console.log(repo, histories.at(-1).commits.length, "commits,", histories.at(-1).commits.filter((c) => c[2]).length, "by", login + ",", files.at(-1).files.length, "of", files.at(-1).total, "files");
}
writeFileSync(new URL("../src/data/evidence.json", import.meta.url), JSON.stringify({ repos: starredOf(await (await read(`/users/${login}/repos?per_page=100&sort=pushed`)).json()), histories, files }));
