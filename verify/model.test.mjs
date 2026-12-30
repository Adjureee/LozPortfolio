// What the CMS holds is what the page shows: nothing lost, nothing twice, in the right order, under an address that finds it again.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({ resolve: (id, context, next) => next(id.startsWith("@/") ? new URL(`../src/${id.slice(2)}.ts`, import.meta.url).href : id, context) });
const { byYear, calm, hashOf, HOME, joinPoints, linkLabel, mediaOf, monthOf, newestFirst, OPEN_SOURCE, ownPhoto, partsOf, PLACES, placesOf, routeOf, stackOf, teamOf, techOf, unitsOf } = await import("../src/components/signal/model.ts");

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const int = (n) => Math.floor(rnd() * n), pick = (list) => list[int(list.length)], maybe = (v) => pick([v, null, undefined]);
const some = (n, make) => Array.from({ length: int(n + 1) }, (_, i) => make(i));

const YEARS = ["First Year", "Second Year", "Third Year", "Fourth Year"];
const PHOTOS = ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", ""];
const TECHS = ["HTML", "html5", "Next.js", "nextjs", "Laravel", "MySQL", " ", "PostgreSQL", "postgres", "Rust", "C++", "C#", "Figma", ""];
const LINKS = ["https://github.com/Me/one", "https://github.com/me/two.git", "https://www.github.com/me/three/", "https://example.com/app", "", null];
const project = (i) => ({
  id: `p${i}`, title: `Project ${i}`, academic_year: pick([...YEARS, "Fifth Year"]), created_at: `20${20 + int(6)}-0${1 + int(9)}-01T00:00:00Z`,
  description: "Words", tech_stack: some(8, () => pick(TECHS)), project_url: pick(LINKS), image_url: maybe(pick(PHOTOS)), gallery_urls: maybe(some(5, () => pick(PHOTOS))),
  team_photo_url: maybe(pick(PHOTOS)), team_photo_urls: maybe(some(3, () => pick(PHOTOS))), team_photo_names: maybe("Ana, Ben"), contributors_urls: maybe(some(3, () => pick(PHOTOS))),
  contributors_data: maybe(some(4, (k) => ({ name: pick(["", `Person ${k}`]), image_url: pick(PHOTOS) })))
});
const repo = (name) => ({ name, description: `About ${name}`, url: `https://github.com/me/${name}`, stars: 1, language: pick(["TypeScript", null]), pushedAt: "" });

test("projects run from first year to fourth, oldest first inside a year, a year the site does not know last", () => {
  for (let n = 0; n < 400; n++) {
    const list = some(12, project), before = JSON.stringify(list), out = byYear(list);
    assert.equal(JSON.stringify(list), before, "the CMS list is left as it was");
    assert.equal(out.length, list.length);
    assert.deepEqual(new Set(out), new Set(list));
    const year = (p) => (YEARS.includes(p.academic_year) ? YEARS.indexOf(p.academic_year) : 4);
    for (let i = 1; i < out.length; i++) {
      assert.ok(year(out[i - 1]) <= year(out[i]));
      if (year(out[i - 1]) === year(out[i])) assert.ok(out[i - 1].created_at <= out[i].created_at);
    }
  }
});

test("every photo of a project is shown once, screens before people, with the names the CMS gives", () => {
  for (let n = 0; n < 1500; n++) {
    const p = project(n), out = mediaOf(p), screens = [p.image_url, ...(p.gallery_urls ?? [])].filter(Boolean);
    const people = [p.team_photo_url, ...(p.team_photo_urls ?? []), ...(p.contributors_data ?? []).map((c) => c.image_url), ...(p.contributors_urls ?? [])].filter(Boolean);
    assert.deepEqual(out.map((m) => m.url), [...new Set([...screens, ...people])]);
    for (const m of out) { assert.equal(m.group, screens.includes(m.url) ? "Screens" : "Team"); assert.ok(m.label.trim()); }
  }
  assert.deepEqual(mediaOf({ ...project(0), image_url: "a", gallery_urls: ["b", "a"], team_photo_url: "t", team_photo_urls: ["u"], contributors_data: [{ name: "Ana", image_url: "c" }, { name: "", image_url: "d" }], contributors_urls: ["c", "e"] }).map((m) => `${m.url} ${m.label} ${m.group}`),
    ["a Cover Screens", "b Screen 1 Screens", "t Team photo Team", "u Team photo 1 Team", "c Ana Team", "d Contributor Team", "e Contributor 2 Team"]);
});

test("the team opens on the owner, by their whole name, and on the first photo when the owner is not there", () => {
  const people = (...names) => names.map((label, i) => ({ url: `${i}`, label, group: "Team" }));
  assert.equal(ownPhoto(people("Christian Cruz", "Ana Lozada", "John Lyold C. Lozada"), "John Lyold Lozada"), 2);
  assert.equal(ownPhoto(people("Team photo", "JOHN LYOLD LOZADA"), "john lyold  lozada"), 1);
  assert.equal(ownPhoto(people("Johnny Lyold Lozadas", "Ana"), "John Lyold Lozada"), 0, "a part of a name is not the name");
  for (const [names, owner] of [[["Ana", "Ben"], "John Lyold Lozada"], [["Ana", "Ben"], " "], [[], "John"]]) assert.equal(ownPhoto(people(...names), owner), 0);
});

test("everybody named in the CMS can be seen: under their photo, or in the words about the team", () => {
  const team = (team_photo_names, ...people) => teamOf({ ...project(0), team_photo_names, contributors_data: people.map(([name, image_url = ""]) => ({ name, image_url })) });
  assert.equal(team(null, ["Ana Cruz"], [" Ben Reyes "], ["Carla Diaz"]), "Ana Cruz, Ben Reyes, Carla Diaz");
  assert.equal(team(null, ["Ana Cruz", "a.jpg"], ["Ben Reyes"]), "Ben Reyes", "a photo already has the name under it");
  assert.equal(team("Ana Cruz, Ben Reyes", ["ben  reyes"], ["Carla Diaz"]), "Ana Cruz, Ben Reyes, Carla Diaz", "nobody twice");
  assert.equal(team("Anabel Cruz", ["Ana"]), "Anabel Cruz, Ana", "a part of a name is not the name");
  assert.equal(team("Ana, Ben"), "Ana, Ben");
  for (const nobody of [team(null), team(""), team(null, [""], ["  "], [null]), teamOf({ ...project(0), team_photo_names: null, contributors_data: null })]) assert.equal(nobody, null);
  for (let n = 0; n < 1000; n++) {
    const p = project(n), words = teamOf(p) ?? "", photos = mediaOf(p);
    for (const c of p.contributors_data ?? []) if (c.name) assert.ok(c.image_url ? photos.some((m) => m.url === c.image_url) : words.includes(c.name), c.name);
  }
});

test("a place is in the menu only when it has something to show", () => {
  const empty = { projects: [], experiences: [], achievements: [] }, seen = (data, repos = []) => placesOf({ ...empty, ...data }, repos).map((p) => p.label).join();
  assert.equal(seen({}), "About,Contact");
  assert.equal(seen({ projects: [1] }), "About,Projects,Contact");
  assert.equal(seen({}, [repo("a")]), "About,Projects,Contact");
  assert.equal(seen({ experiences: [1] }), "About,Experience,Contact");
  assert.equal(seen({ achievements: [1] }), "About,Achievements,Contact");
});

test("the vault holds every CMS project as the CMS gives it, then each starred repository that no project already links to", () => {
  for (let n = 0; n < 600; n++) {
    const projects = some(9, project), repos = ["one", "two", "three", "four"].slice(0, int(5)).map(repo), out = unitsOf(projects, repos), own = out.slice(0, projects.length), open = out.slice(projects.length);
    assert.deepEqual(own.map((u) => u.id), byYear(projects).map((p) => p.id), "all projects, in order, first");
    own.forEach((u) => {
      const p = projects.find((x) => x.id === u.id);
      assert.deepEqual([u.title, u.ring, u.text, u.url, u.team, u.caseStudy], [p.title, p.academic_year, p.description, p.project_url, teamOf(p), `/project/${p.id}`]);
      assert.deepEqual(u.tech, [...new Set(p.tech_stack.filter((t) => t.trim()).map((t) => techOf(t).name))], "each technology once, none added");
    });
    const taken = new Set(own.map((u) => u.repo).filter(Boolean));
    assert.deepEqual(open.map((u) => u.id), repos.filter((r) => !taken.has(`me/${r.name}`)).map((r) => r.name), "a repository is never shown twice");
    for (const u of open) { const r = repos.find((x) => x.name === u.id); assert.deepEqual([u.ring, u.text, u.url, u.tech, u.team, u.caseStudy, u.media], [OPEN_SOURCE, r.description, r.url, r.language ? [r.language] : [], null, null, []]); }
  }
});

test("every place and every project has an address that leads back to it", () => {
  const units = [...unitsOf([{ ...project(1), id: "9ff7bfc9-067a-4813-b917-02e22a8ab345" }], [repo("mcp-bench")]), { id: "odd name/50% #1" }];
  for (const { place } of PLACES) assert.deepEqual(routeOf(hashOf({ place, unit: null }), units), { place, unit: null });
  for (const u of units) assert.deepEqual(routeOf(hashOf({ place: "projects", unit: u.id }), units), { place: "projects", unit: u.id });
  assert.deepEqual(["#home", "#projects", "#experience", "#achievements", "#contact"], PLACES.map((p) => hashOf({ place: p.place, unit: null })), "links that are already out there keep working");
  assert.deepEqual(PLACES.map((p) => p.label), ["About", "Projects", "Experience", "Achievements", "Contact"]);
  for (const [old, place] of [["#about", "about"], ["#craft", "about"], ["#open-source", "projects"]]) assert.deepEqual(routeOf(old, units), { place, unit: null });
  for (const gone of ["#work/deleted", "#work/", "#work/%E0%A4%A"]) assert.deepEqual(routeOf(gone, units), { place: "projects", unit: null }, "a project that is gone leads to the list");
  for (const odd of ["", "#", "#nothing", "#constructor", "#__proto__", "#toString", "#<script>"]) assert.deepEqual(routeOf(odd, units), HOME);
});

test("a link is called what it is, and technologies are named and layered once", () => {
  for (const url of ["https://github.com/a/b", "https://www.gitlab.com/a/b", "http://bitbucket.org/a/b"]) assert.equal(linkLabel(url), "Source code");
  for (const url of ["https://github.com.example.org/a", "https://example.com/github.com/"]) assert.equal(linkLabel(url), "Live site");
  for (const [raw, name] of [["C++", "C++"], ["C#", "C#"], ["c", "C"], ["Node JS", "Node.js"], [" Rust ", "Rust"], ["tailwindcss", "Tailwind CSS"], ["Constructor", "Constructor"]]) assert.equal(techOf(raw).name, name);
  assert.deepEqual(partsOf(["PHP", "Laravel", "MySQL", "HTML5", "Figma", "Zig"]), [
    { name: "Interface", parts: ["HTML5"] }, { name: "Application", parts: ["PHP", "Laravel"] }, { name: "Data", parts: ["MySQL"] }, { name: "Tools", parts: ["Figma"] }, { name: "Also used", parts: ["Zig"] }]);
  assert.deepEqual(partsOf([]), []);
  /* the names in the CMS and of the repositories, as they are written on the page */
  const layers = { Interface: ["HTML5", "CSS3", "JavaScript", "TypeScript", "Tailwind CSS", "React", "Next.js", "Flutter"], Application: ["PHP", "Laravel", "Java", "Python", "FastAPI", "Django", "Node.js", "Apache"], Data: ["MySQL", "PostgreSQL", "Supabase", "Firebase", "SQLite"], Tools: ["PostCSS", "Git", "Figma", "Docker", "Vite"] };
  for (const [layer, names] of Object.entries(layers)) for (const name of names) for (const raw of [name, name.toLowerCase(), name.replace(/[ .]/g, "")]) assert.deepEqual(techOf(raw), { name, layer });
  assert.deepEqual([calm("HELLO THERE"), calm("As written"), calm("")], ["Hello there", "As written", ""]);
});

test("every technology belongs to a project that is shown, or to this site, once and most used first", () => {
  const unit = (id, tech, repo) => ({ id, tech, repo });
  const stack = stackOf([unit("a", ["PHP", "Javascript", "HTML"], "one"), unit("b", ["JavaScript", "php", "html5", "Laravel", " Rust "], null), unit("c", [], "two")], { one: ["PHP", "Blade"], two: ["TypeScript", "Dockerfile"], gone: ["Java"] }, ["React", "TypeScript"]);
  assert.deepEqual(stack.map((t) => [t.name, t.units.join(), t.here]), [
    ["HTML5", "0,1", false], ["JavaScript", "0,1", false], ["TypeScript", "2", true], ["PHP", "0,1", false], ["React", "", true], ["Laravel", "1", false], ["Rust", "1", false]]);
  assert.deepEqual(stackOf([unit("a", ["日本", "Ωmega"], null), unit("b", ["日本"], null)], {}, []).map((t) => [t.name, t.units.length]), [["日本", 2], ["Ωmega", 1]], "a name in other letters is a name too");
  assert.deepEqual(stackOf([], {}, []), []);
  for (let n = 0; n < 300; n++) {
    const units = unitsOf(some(9, project), some(5, (i) => repo(`r${i}`))), files = Object.fromEntries(units.filter((u) => u.repo).map((u) => [u.repo, some(3, () => pick(["PHP", "Blade", "Java", "Python", "HTML"]))]));
    const made = stackOf(units, files, ["React"]), uses = made.map((t) => t.units.length + Number(t.here));
    assert.ok(uses.every((v, i) => v > 0 && (i === 0 || v <= uses[i - 1])), "each has a use, the most used first");
    assert.equal(new Set(made.map((t) => t.name.toLowerCase().replace(/[^a-z0-9+#]/g, ""))).size, made.length, "none twice");
    for (const t of made) { assert.equal(new Set(t.units).size, t.units.length); for (const at of t.units) assert.ok([...units[at].tech, ...(files[units[at].repo] ?? [])].some((raw) => techOf(raw).name === t.name), `${units[at].title} does use ${t.name}`); }
    units.forEach((u, i) => u.tech.forEach((raw) => assert.ok(made.some((t) => t.name === techOf(raw).name && t.units.includes(i)), `${raw} is not lost`)));
  }
});

test("records run from what is still going on to the oldest, undated ones last, none lost", () => {
  const DATES = ["Sep 2024 - Present", "April 2026", "Sep 2025", "2023", "soon", "", "Dec. 5, 2021", "January 2026", "2020 - 2022"];
  const when = (r) => (r.now || /present/i.test(r.date) ? Infinity : monthOf(r.date) ?? -1);
  for (let n = 0; n < 800; n++) {
    const list = some(8, (i) => ({ id: i, date: pick(DATES), now: pick([true, false, false]) })), out = newestFirst(list, (r) => r.date, (r) => r.now);
    assert.equal(out.length, list.length);
    assert.deepEqual(new Set(out), new Set(list));
    for (let i = 1; i < out.length; i++) assert.ok(when(out[i - 1]) > when(out[i]) || (when(out[i - 1]) === when(out[i]) && out[i - 1].id < out[i].id));
  }
  for (const [text, month] of [["Sep 2024 - Present", 2024 * 12 + 8], ["2023", 2023 * 12], ["January 5, 2026", 2026 * 12], ["Dec 2019", 2019 * 12 + 11], ["none", null], ["", null]]) assert.equal(monthOf(text), month, text);
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].forEach((m, i) => { for (const word of [m, m.slice(0, 3), m.toUpperCase()]) assert.equal(monthOf(`${word} 2025`), 2025 * 12 + i); });
  const order = (dates) => newestFirst(dates, (d) => d);
  for (const now of ["2019 to present", "Current", "ongoing", "2018 - now"]) assert.deepEqual(order(["2026", now]), [now, "2026"]);
  assert.deepEqual(order(["Presentation 2020", "2026"]), ["2026", "Presentation 2020"], "a word that only starts like it does not count");
});

test("a sentence the CMS stores over several lines is put back together", () => {
  assert.deepEqual(joinPoints(["• Built a", "system,", "tested it", "", "Led a team"]), ["Built a, system, tested it", "Led a team"]);
  assert.deepEqual(joinPoints(["lower case first", "Then this"]), ["lower case first", "Then this"]);
  assert.deepEqual(joinPoints([]), []);
});
