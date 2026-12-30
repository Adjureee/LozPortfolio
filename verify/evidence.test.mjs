// node --test verify/evidence.test.mjs
// The rules that turn GitHub data into numbers on the page, on small made-up repositories.
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarOf, binsOf, bytesOf, dateOf, dayOf, historyOf, isSource, languageOf, languagesOf, layersOf, mainLanguages, monthsOf, repoOf, shareOf, sourceFiles, starredOf } from "../src/lib/evidence-rules.ts";

const commit = (sha, date, login) => ({ sha: sha.padEnd(40, "0"), author: login ? { login } : null, commit: { author: { date } } });
const files = (...paths) => paths.map((p, i) => [p, 100 + i]);

test("only a link to one GitHub repository names a repository", () => {
  for (const url of ["https://github.com/Adjureee/SupplyBridge", "http://www.github.com/adjureee/supplybridge.git", "https://github.com/adjureee/SupplyBridge/tree/main?x=1#readme"]) assert.equal(repoOf(url), "adjureee/supplybridge");
  for (const url of [null, undefined, "", "https://github.com/adjureee", "https://example.com/a/b", "https://github.com.evil.com/a/b", "javascript:alert(1)//github.com/a/b", "https://gitlab.com/a/b"]) assert.equal(repoOf(url), null);
});

test("a commit is mine only when GitHub ties it to my account", () => {
  const h = historyOf([commit("c", "2024-12-02T01:00:00Z", "someone"), commit("a", "2024-11-07T15:59:00Z", "Adjureee"), commit("b", "2024-11-07T16:01:00Z", null)], "adjureee");
  assert.deepEqual(h.map((c) => [c[0][0], c[2]]), [["a", 1], ["b", 0], ["c", 0]]);
  assert.equal(h[1][1] - h[0][1], 1, "16:00 UTC is midnight in the Philippines");
  assert.equal(dateOf(h[0][1]), "7 Nov 2024");
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((m, i) => { const day = dayOf(`2025-${String(i + 1).padStart(2, "0")}-15T04:00:00Z`); assert.equal(dateOf(day), `15 ${m} 2025`); assert.equal(monthsOf(day, day), `${m} 2025`); });
  assert.deepEqual(historyOf([{ sha: "x", author: null, commit: { author: null } }, commit("y", "no date", "adjureee")], "adjureee"), [], "a commit without a date cannot be put on a day");
});

test("open source is original work that others starred, most starred first, four at most", () => {
  const raw = (name, stars, more) => ({ name, description: "Words", html_url: `https://github.com/me/${name}`, stargazers_count: stars, language: null, pushed_at: "2026-01-01", fork: false, ...more });
  const list = [raw("d", 1), raw("fork", 90, { fork: true }), raw("none", 0), raw("silent", 9, { description: null }), raw("b", 5, { pushed_at: "2025-01-01" }), raw("a", 5), raw("c", 3, { language: "Go" }), raw("e", 1, { pushed_at: "2024-01-01" })];
  assert.deepEqual(starredOf(list).map((r) => r.name), ["a", "b", "c", "d"]);
  assert.deepEqual(starredOf(list)[2], { name: "c", description: "Words", url: "https://github.com/me/c", stars: 3, language: "Go", pushedAt: "2026-01-01" });
  assert.deepEqual(starredOf([raw("none", 0), raw("one", 1)]).map((r) => r.name), ["one"], "nobody starred it");
  assert.deepEqual(starredOf([]), []);
});

test("the saved copy can stand in for GitHub: every repository it names has its history and its files", () => {
  const saved = JSON.parse(readFileSync(new URL("../src/data/evidence.json", import.meta.url), "utf8"));
  assert.ok(saved.repos.length > 0);
  for (const r of saved.repos) assert.ok(r.name && r.description && repoOf(r.url), r.name);
  for (const repo of [...saved.repos.map((r) => repoOf(r.url)), ...saved.histories.map((h) => h.repo)]) {
    assert.ok(saved.histories.find((h) => h.repo === repo)?.commits.length > 0, `${repo} has a history`);
    assert.ok(saved.files.find((f) => f.repo === repo)?.files.length > 0, `${repo} has files`);
  }
});

test("a folder that holds most of the project is opened, and every layer carries the name of its real folder", () => {
  const many = (dir, n) => Array.from({ length: n }, (_, i) => `${dir}f${String(i).padStart(2, "0")}.php`), named = (list) => layersOf(files(...list.sort())).map((l) => `${l.name} ${l.files.length}`);
  assert.deepEqual(named([...many("app/Http/", 12), ...many("app/Models/", 7), ...many("app/", 2), ...many("db/", 3), ...many("", 1)]), ["app/Http 12", "app/Models 7", "db 3", "app 2", "root 1"]);
  assert.deepEqual(named([...many("src/", 9), ...many("db/", 2)]), ["src 9", "db 2"], "a folder without folders stays closed");
  assert.deepEqual(named([...many("a/x/", 3), ...many("a/y/", 4), ...many("b/", 2)]), ["a 7", "b 2"], "a small one too");
  assert.deepEqual(named(["a", "b", "c", "d", "e", "f", "g", "h"].flatMap((d, i) => many(`${d}/`, 9 - i))), ["a 9", "b 8", "c 7", "d 6", "e 5", "f 4", "2 small folders 5"]);
  const list = [...many("a/x/", 9), ...many("a/y/", 5), ...many("b/", 1)].sort(), layers = layersOf(files(...list));
  for (const l of layers) for (const i of l.files) assert.ok(list[i].startsWith(`${l.name}/`), "a file lies on the plate of its own folder");
});

test("a share is stated only when every commit was read and there are enough of them", () => {
  const of = (n, mine) => Array.from({ length: n }, (_, i) => ["x", i, i < mine ? 1 : 0]);
  assert.deepEqual(shareOf({ commits: of(182, 97), partial: false }), { mine: 97, total: 182 });
  assert.equal(shareOf({ commits: of(182, 97), partial: true }), null);
  assert.equal(shareOf({ commits: of(9, 9), partial: false }), null);
  assert.equal(shareOf(undefined), null);
});

test("uploads, libraries, builds, pictures and secrets are never shown", () => {
  for (const p of ["uploads/id-card.jpg", "public/uploads/a.php", "vendor/x.php", "a/node_modules/b.js", ".env", "app/.env.local", ".github/x.yml", "a.png", "db.sqlite", "package-lock.json", "public/js/bootstrap.bundle.js", "x.min.js", "LICENSE", "report.pdf"]) assert.equal(isSource(p), false, p);
  for (const p of ["app/Models/User.php", "resources/views/home.blade.php", "package.json", "README.md", "src/upload.ts", "tests/build.test.ts"]) assert.equal(isSource(p), true, p);
});

test("every file is in exactly one layer and one language, whatever the project looks like", () => {
  const cases = [[], files("a.js"), files("a/b/c/d.js", "a/b/c/e.js"), files(...Array.from({ length: 40 }, (_, i) => `f${i}/x.php`)), files(...Array.from({ length: 60 }, (_, i) => `src/m${i % 9}/k${i}.ts`), "README.md"), files(...Array.from({ length: 30 }, (_, i) => `src/${i}.ts`))];
  for (const list of cases) for (const split of [layersOf(list), languagesOf(list)]) {
    assert.deepEqual(split.flatMap((l) => l.files).sort((a, b) => a - b), list.map((_, i) => i));
    assert.ok(split.every((l) => l.files.length > 0 && l.name));
  }
  for (const list of cases) assert.ok(layersOf(list).length <= 7);
});

test("a project is written in what at least a quarter of its files are", () => {
  assert.deepEqual(mainLanguages(files("a.php", "b.php", "c.php", "d.py")), ["PHP", "Python"]);
  assert.deepEqual(mainLanguages(files("a.php", "b.php", "c.php", "d.php", "e.py")), ["PHP"]);
  assert.deepEqual(mainLanguages([]), []);
});

test("every commit is on the dial once, on its own day or step", () => {
  const c = [0, 0, 3, 3, 3, 400].map((d) => ["x", d, 1]), { days, bins } = binsOf(c);
  assert.equal(bins.flat().length, 6);
  assert.ok(bins.length <= 97);
  bins.forEach((bin, i) => bin.forEach((x) => assert.equal(Math.floor(x[1] / days), i)));
  assert.deepEqual(binsOf([]).bins, []);
});

test("words around the numbers", () => {
  assert.equal(monthsOf(dayOf("2024-11-07T00:00:00Z"), dayOf("2024-12-17T00:00:00Z")), "Nov 2024 to Dec 2024");
  assert.equal(monthsOf(20000, 20000), monthsOf(20000, 20001));
  assert.equal(languageOf("a/home.blade.php"), "Blade");
  const names = { PHP: ["php"], JavaScript: ["js", "mjs", "jsx"], TypeScript: ["ts", "tsx"], CSS: ["css", "scss"], HTML: ["html"], SQL: ["sql"], Python: ["py"], Java: ["java"], Dart: ["dart"], Shell: ["sh", "ps1", "bat"], Config: ["json", "yml", "toml", "xml", "ini"], Text: ["md", "txt"], Reports: ["jrxml"], Forms: ["form"] };
  for (const [name, endings] of Object.entries(names)) for (const e of endings) for (const path of [`a/b.${e}`, `b.x.${e.toUpperCase()}`]) assert.equal(languageOf(path), name);
  for (const odd of ["artisan", "notes.constructor", "a/b.toString"]) assert.equal(languageOf(odd), "Other");
  assert.deepEqual([bytesOf(12), bytesOf(1023), bytesOf(1024), bytesOf(1048575), bytesOf(1048576), bytesOf(2048), bytesOf(20480), bytesOf(3145728)], ["12 B", "1023 B", "1.0 KB", "1024 KB", "1.0 MB", "2.0 KB", "20 KB", "3.0 MB"]);
  assert.deepEqual(sourceFiles([{ path: "b.php", type: "blob", size: 5 }, { path: "a", type: "tree" }, { path: "a/a.php", type: "blob", size: 7 }]), [["a/a.php", 7], ["b.php", 5]]);
});

test("the calendar puts every commit on its own date, once, and leaves nobody out", () => {
  const saved = JSON.parse(readFileSync(new URL("../src/data/evidence.json", import.meta.url), "utf8")).histories;
  const sameStart = [{ repo: "a/b", commits: ["2025-02-01", "2025-02-28", "2025-03-01", "2025-03-01", "2026-03-01"].map((d, i) => ["c" + i, dayOf(d + "T04:00:00Z"), i % 2]) }]; // February and March 2025 both start on a Saturday
  for (const list of [saved, saved.slice(0, 1), [...saved].reverse(), sameStart, []]) {
    const { commits, places, pages } = calendarOf(list), all = list.flatMap((h) => h.commits);
    assert.equal(commits.length, all.length);
    assert.deepEqual(commits.map((c) => c.commit[0] + c.repo).sort(), list.flatMap((h) => h.commits.map((c) => c[0] + h.repo)).sort());
    assert.equal(commits.filter((c) => c.commit[2]).length, all.filter((c) => c[2]).length);
    const taken = new Set();
    commits.forEach(({ commit }, i) => {
      if (i) assert.ok(commit[1] >= commits[i - 1].commit[1], "oldest first");
      const p = places[i], page = pages[p.page], date = p.row * 7 + p.column - page.lead + 1, real = new Date(commit[1] * 86_400_000);
      assert.equal(`${date} ${page.month}`, dateOf(commit[1]));
      assert.equal(p.column, real.getUTCDay(), "under its own weekday");
      assert.ok(date >= 1 && date <= page.days && p.row < 6);
      const place = [p.page, p.column, p.row, p.below].join();
      assert.ok(!taken.has(place), "no two in one place");
      taken.add(place);
      if (p.below) assert.ok(taken.has([p.page, p.column, p.row, p.below - 1].join()), "nothing hangs in the air");
    });
    pages.forEach((p, i) => { assert.equal(places[p.from].page, i); if (i) assert.equal(places[p.from - 1].page, i - 1); });
    assert.equal(new Set(pages.map((p) => p.month)).size, pages.length);
  }
});
