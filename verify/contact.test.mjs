/* The contact action runs for real, only its imports are replaced: no network, no keys, no live database.
   node --test verify/contact.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, mock, test } from "node:test";

const fakes = {
  "next/cache": "export const revalidatePath = () => {};",
  "next/navigation": "export const redirect = () => { throw new Error('redirect'); };",
  "@/lib/data": "export const isCurrentUserAdmin = async () => false;",
  "@/lib/supabase/admin": "export const createAdminClient = () => globalThis.fakeSupabase;"
};
registerHooks({
  resolve: (specifier, context, next) =>
    Object.hasOwn(fakes, specifier)
      ? { url: `data:text/javascript,${encodeURIComponent(fakes[specifier])}`, shortCircuit: true }
      : next(specifier, context)
});
const { submitContactForm } = await import("../src/app/actions/contact.ts");

const MINUTE = 60_000;
let rows; // the fake `messages` table
let failRead; // what a broken read answers, or null when the table works
let failSave; // what a refused insert answers, or null

globalThis.fakeSupabase = {
  from(table) {
    assert.equal(table, "messages");
    return {
      async insert(added) {
        if (failSave) return { error: failSave };
        rows.push(...added.map((row) => ({ ...row, created_at: new Date().toISOString() })));
        return { error: null };
      },
      select(column) {
        let found = rows;
        const query = {
          gte(key, value) {
            found = found.filter((row) => row[key] >= value);
            return query;
          },
          limit(most) {
            found = found.slice(0, most);
            return query;
          },
          then: (resolve) => resolve(failRead ?? { data: found.map((row) => ({ [column]: row[column] })), error: null })
        };
        return query;
      }
    };
  }
};

function send(fields = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: "Ana", email: "ana@example.com", message: "Hello", ...fields })) {
    form.set(key, value);
  }
  return submitContactForm(form);
}

beforeEach(() => {
  rows = [];
  failRead = failSave = null;
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-01-01T12:00:00Z") });
  mock.method(console, "error", () => {});
});

test("a normal message is saved as it was written", async () => {
  await send({ message: "  Hello there  " });
  assert.equal(rows.length, 1);
  const { name, email, message, is_read } = rows[0];
  assert.deepEqual(
    { name, email, message, is_read },
    { name: "Ana", email: "ana@example.com", message: "Hello there", is_read: false }
  );
});

test("the 4th quick message from one sender is refused, other senders still get through", async () => {
  await send();
  await send({ email: "ANA@example.com" });
  await send();
  await assert.rejects(send(), /Too many messages/);
  await assert.rejects(send({ email: "Ana@Example.com" }), /Too many messages/);
  assert.equal(rows.length, 3);

  await send({ email: "ben@example.com" });
  assert.equal(rows.length, 4);
});

test("a sender can write again once 10 minutes have passed", async () => {
  for (let i = 0; i < 3; i++) await send();
  mock.timers.tick(10 * MINUTE);
  await assert.rejects(send(), /Too many messages/);
  mock.timers.tick(1);
  await send();
  assert.equal(rows.length, 4);
});

test("changing the address for every message stops at 10 in 10 minutes", async () => {
  for (let i = 0; i < 10; i++) await send({ email: `bot${i}@example.com` });
  await assert.rejects(send({ email: "bot10@example.com" }), /Too many messages/);
  assert.equal(rows.length, 10);

  mock.timers.tick(10 * MINUTE + 1);
  await send({ email: "bot10@example.com" });
  assert.equal(rows.length, 11);
});

test("when recent messages cannot be counted, nothing is saved", async () => {
  /* the second answer is what supabase-js gives for a 404 without a body: no rows and no error */
  for (const answer of [{ data: null, error: { message: "timeout" } }, { data: null, error: null }]) {
    failRead = answer;
    await assert.rejects(send(), /Failed to send message/);
  }
  assert.equal(rows.length, 0);
});

test("the length limit is the form's 500, and a line break counts once as it does there", async () => {
  await send({ message: "a".repeat(500) });
  await assert.rejects(send({ message: "a".repeat(501) }), /maximum allowed length/);

  /* browsers send every line break of a form as \r\n, the form's counter sees \n */
  const lines = `${"a".repeat(249)}\n${"b".repeat(250)}`;
  await send({ message: lines.replace("\n", "\r\n") });
  assert.deepEqual(rows.map((row) => row.message), ["a".repeat(500), lines]);
});

test("a message with an empty field, a name or address that is too long, or no real address is refused", async () => {
  for (const field of ["name", "email", "message"]) await assert.rejects(send({ [field]: "   " }), /All fields are required/);
  await assert.rejects(send({ name: "a".repeat(101) }), /maximum allowed length/);
  await assert.rejects(send({ email: `${"a".repeat(243)}@example.com` }), /maximum allowed length/);
  await assert.rejects(send({ email: "ana@example" }), /valid email address/);
  assert.equal(rows.length, 0);

  await send({ name: "a".repeat(100), email: `${"a".repeat(242)}@example.com` });
  assert.equal(rows.length, 1);
});

test("a message that the table refuses is not reported as sent", async () => {
  failSave = { message: "timeout" };
  await assert.rejects(send(), /Failed to send message/);
});

test("a filled trap field is ignored without an error and without a row", async () => {
  await send({ website: "https://spam.example" });
  assert.equal(rows.length, 0);
});
