/* The dashboard actions run for real, only their imports are replaced: no network, no keys, no live database.
   node --test verify/cms.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

const fakes = {
  "next/cache": "export const revalidatePath = (path) => { globalThis.refreshed.push(path); };",
  "server-only": "",
  "@/lib/data": "export const isCurrentUserAdmin = async () => globalThis.signedIn();",
  "@/lib/cloudinary": "export const uploadToCloudinary = async (file) => `https://photos.test/${file.name}`;",
  "@/lib/supabase/admin": "export const createAdminClient = () => globalThis.fakeSupabase;",
  "clsx": "export const clsx = null;",
  "tailwind-merge": "export const twMerge = null;"
};
registerHooks({
  resolve: (specifier, context, next) => {
    if (Object.hasOwn(fakes, specifier)) {
      return { url: `data:text/javascript,${encodeURIComponent(fakes[specifier])}`, shortCircuit: true };
    }
    const real = { "@/lib/utils": "../src/lib/utils.ts", "@/lib/as-admin": "../src/lib/as-admin.ts" }[specifier];
    return next(real ? new URL(real, import.meta.url).href : specifier, context);
  }
});
const cms = await import("../src/app/actions/cms.ts");

console.error = () => {}; // each refused write is also logged for the owner, which is only noise here

let writes; // what reached the fake database
let refuse; // the error the database answers with, or null when it works

/* supabase-js never throws for a refused write, it answers with an `error` */
globalThis.fakeSupabase = {
  from(table) {
    const write = (kind, row) => {
      if (!refuse) writes.push({ table, kind, row });
      return Promise.resolve({ data: null, error: refuse });
    };
    return {
      upsert: (row) => write("upsert", row),
      insert: ([row]) => write("insert", row),
      update: (row) => ({ eq: (key, value) => write("update", { ...row, [key]: value }) }),
      delete: () => ({ eq: (key, value) => write("delete", { [key]: value }) })
    };
  }
};

beforeEach(() => {
  writes = [];
  refuse = null;
  globalThis.refreshed = [];
  globalThis.signedIn = () => true;
});

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const one of [value].flat()) data.append(key, one);
  }
  return data;
}
const photo = (name) => new File(["pixels"], name, { type: "image/png" });
const url = (name) => `https://photos.test/${name}`;

const actions = [
  ["saveSiteConfig", "site_config", "upsert"],
  ["saveProject", "projects", "upsert"],
  ["deleteProject", "projects", "delete"],
  ["saveAchievement", "achievements", "insert", { title: "T" }],
  ["saveAchievement", "achievements", "update"],
  ["deleteAchievement", "achievements", "delete"],
  ["saveExperience", "experiences", "upsert"],
  ["deleteExperience", "experiences", "delete"],
  ["saveContacts", "contact_settings", "upsert"]
];

for (const [name, table, kind, fields = { id: "7", title: "T" }] of actions) {
  test(`${name}, ${kind}: a write that the database refuses is reported, not shown as saved`, async () => {
    refuse = { message: "value too long" };
    /* a thrown reason would never reach the page in production, so it has to be the answer */
    assert.match((await cms[name](form(fields))).error, /value too long/);
    assert.deepEqual(globalThis.refreshed, []);
  });

  test(`${name}, ${kind}: a write that works is stored once and refreshes the site`, async () => {
    assert.deepEqual(await cms[name](form(fields)), {});
    assert.deepEqual(writes.map((write) => [write.table, write.kind, write.row.id]), [[table, kind, fields.id]]);
    assert.ok(globalThis.refreshed.includes("/") && globalThis.refreshed.includes("/dashboard"));
  });
}

test("signed out and no answer both write nothing, and say different things", async () => {
  const said = new Set();
  for (const [name, , , fields = { id: "7", title: "T" }] of actions) {
    globalThis.signedIn = () => false;
    const out = (await cms[name](form(fields))).error;
    globalThis.signedIn = () => { throw new Error("no answer"); };
    const unknown = (await cms[name](form(fields))).error;
    assert.match(out, /signed out/);
    assert.match(unknown, /no answer/);
    assert.doesNotMatch(unknown, /signed out/);
    said.add(out).add(unknown);
  }
  assert.equal(said.size, 2);
  assert.deepEqual([writes, globalThis.refreshed], [[], []]);
});

const galleries = [
  { label: "gallery", files: "gallery", old: "existing_gallery_urls", clear: "clear_gallery", column: "gallery_urls" },
  { label: "team photos", files: "team_photos", old: "existing_team_photo_urls", clear: "clear_team_photos", column: "team_photo_urls" }
];

for (const { label, files, old, clear, column } of galleries) {
  const existing = JSON.stringify([url("old-1.png"), url("old-2.png")]);
  const saved = async (fields) => {
    await cms.saveProject(form({ id: "7", title: "T", [old]: existing, ...fields }));
    return writes[0].row[column];
  };

  test(`${label}: clearing while choosing new photos removes the old ones and keeps the new ones`, async () => {
    const chosen = [photo("new-1.png"), photo("new-2.png")];
    assert.deepEqual(await saved({ [clear]: "true", [files]: chosen }), [url("new-1.png"), url("new-2.png")]);
  });

  test(`${label}: clearing without new photos leaves none`, async () => {
    /* a browser sends one empty file when nothing was chosen */
    assert.equal(await saved({ [clear]: "true", [files]: new File([], "") }), null);
  });

  test(`${label}: without clearing, new photos come after the old ones`, async () => {
    assert.deepEqual(await saved({ [files]: photo("new-1.png") }), [url("old-1.png"), url("old-2.png"), url("new-1.png")]);
  });
}

test("clearing one of the two galleries leaves the other alone", async () => {
  await cms.saveProject(form({
    id: "7",
    existing_gallery_urls: JSON.stringify([url("old.png")]),
    existing_team_photo_urls: JSON.stringify([url("team.png")]),
    clear_gallery: "true",
    gallery: photo("new.png")
  }));
  assert.deepEqual([writes[0].row.gallery_urls, writes[0].row.team_photo_urls], [[url("new.png")], [url("team.png")]]);
});
