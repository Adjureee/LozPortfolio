/* Who may use the dashboard, asked through the real supabase-js with a pretend server behind it. "No answer" must never be read as "signed out".
   node --test verify/sign-in.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const fakes = {
  "server-only": "",
  "react": "export const cache = (work) => work;",
  "@/lib/supabase/public": "export const createPublicClient = null;",
  "@/lib/supabase/server": "export const createClient = async () => globalThis.asker;"
};
registerHooks({
  resolve: (specifier, context, next) => (Object.hasOwn(fakes, specifier)
    ? { url: `data:text/javascript,${encodeURIComponent(fakes[specifier])}`, shortCircuit: true }
    : next(specifier, context))
});
const { isCurrentUserAdmin } = await import("../src/lib/data.ts");

const user = { id: "u1", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const yes = () => reply(200, user), admin = () => reply(200, [{ id: "a1" }]);

/** Asks with a stored sign-in, or without one, while the two services answer as given. */
async function ask({ auth = yes, table = admin, stored = true }) {
  const session = { access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Date.now() / 1000 + 3600, user };
  const kept = new Map(stored ? [["k", JSON.stringify(session)]] : []);
  globalThis.asker = createClient("http://pretend.test", "key", {
    auth: { storageKey: "k", autoRefreshToken: false, storage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } },
    global: { fetch: async (url) => (String(url).includes("/auth/v1/") ? auth() : table()) }
  });
  return isCurrentUserAdmin();
}

test("the admin gets in, somebody else and nobody do not", async () => {
  assert.equal(await ask({}), true);
  assert.equal(await ask({ table: () => reply(200, []) }), false);
  assert.equal(await ask({ stored: false }), false);
});

for (const [status, code] of [[401, "bad_jwt"], [403, "session_not_found"], [403, "bad_jwt"], [404, "user_not_found"]]) {
  test(`the answer ${status} ${code} means signed out`, async () => {
    assert.equal(await ask({ auth: () => reply(status, { code: status, error_code: code, msg: code }) }), false);
  });
}

const silent = () => { throw new TypeError("fetch failed"); };
const garbled = () => new Response("<html>gateway</html>", { status: 500 });
for (const [name, down] of [["out of reach", silent], ["unreadable", garbled], ...[429, 500, 502, 503, 504].map((status) => [status, () => reply(status, { message: "busy" })])]) {
  test(`the sign-in service is ${name}: not known, and never let in`, async () => {
    await assert.rejects(ask({ auth: down }), /could not be checked/);
  });
}
for (const [name, down] of [["out of reach", silent], ["500", () => reply(500, { message: "busy" })]]) {
  test(`the table of admins is ${name}: not known, and never let in`, async () => {
    await assert.rejects(ask({ table: down }), /could not be checked/);
  });
}
