// node verify/evidence.git.mjs <clone> <owner/name> <author pattern> [branch, when the clone holds work that is not on GitHub]
// Compares the saved evidence with a real clone: every commit, its day, whose it is, and every file with its size.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dayOf, sourceFiles } from "../src/lib/evidence-rules.ts";

const [dir, repo, me, at = "HEAD"] = process.argv.slice(2), git = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8", maxBuffer: 1 << 26 }).trim();
const saved = JSON.parse(readFileSync(process.env.EVIDENCE ?? new URL("../src/data/evidence.json", import.meta.url), "utf8")), h = saved.histories.find((x) => x.repo === repo), f = saved.files.find((x) => x.repo === repo);
const log = git("log", at, "--format=%H|%aI|%an <%ae>").split("\n").map((l) => l.split("|")), mine = new RegExp(me, "i");
const known = new Map(h.commits.map((c) => [c[0], c])), wrong = [];
for (const [sha, date, author] of log) {
  const c = known.get(sha.slice(0, 7));
  if (!c) wrong.push(`commit ${sha.slice(0, 7)} is not in the evidence`);
  else if (c[1] !== dayOf(date)) wrong.push(`commit ${c[0]} is on another day`);
  else if (Boolean(c[2]) !== mine.test(author)) wrong.push(`commit ${c[0]} is given to the wrong side`);
}
if (log.length !== h.commits.length) wrong.push(`${log.length} commits in git, ${h.commits.length} in the evidence`);
const tree = git("ls-tree", "-r", "-l", at).split("\n").map((l) => l.match(/^\d+ (\w+) \w+ +(\d+|-)\t(.*)$/)).map((m) => ({ type: m[1], size: Number(m[2]), path: m[3].replace(/^"|"$/g, "") }));
if (tree.length !== f.total) wrong.push(`${tree.length} files in git, ${f.total} in the evidence`);
if (JSON.stringify(sourceFiles(tree)) !== JSON.stringify(f.files)) wrong.push("the file list differs");
console.log(repo, `${log.length} commits, ${log.filter((l) => mine.test(l[2])).length} mine, ${f.files.length} of ${tree.length} files:`, wrong.length ? `WRONG\n  ${wrong.slice(0, 5).join("\n  ")}` : "same as git");
process.exit(wrong.length ? 1 : 0);
