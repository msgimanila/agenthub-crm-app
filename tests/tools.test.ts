import { test } from "node:test";
import assert from "node:assert/strict";
import { crmTools, type Db } from "../agenthub-tools.ts";
import { createKey, hashKey, listKeys, ownerForKey, revokeKey } from "../lib/keys.ts";

type Row = Record<string, any>;

// A small fake of the Supabase calls the code uses: select, order, limit, eq, is, ilike, insert, update,
// single, maybeSingle. Tables are plain arrays, so a test can read exactly what was stored.
function fakeDb(seed: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = { ...seed };
  let n = 0;
  const db = {
    from(table: string) {
      tables[table] ??= [];
      const rows = tables[table];
      type St = {
        filters: ((r: Row) => boolean)[];
        order?: { c: string; asc: boolean };
        limit?: number;
        insert?: Row;
        update?: Row;
        single?: boolean;
      };
      const st: St = { filters: [] };
      const api: any = {
        select: () => api,
        order: (c: string, o: { ascending: boolean }) => ((st.order = { c, asc: o.ascending }), api),
        limit: (k: number) => ((st.limit = k), api),
        eq: (c: string, v: unknown) => (st.filters.push((r) => r[c] === v), api),
        is: (c: string, v: unknown) => (st.filters.push((r) => (v === null ? r[c] == null : r[c] === v)), api),
        ilike: (c: string, p: string) => {
          const needle = p.replace(/%/g, "").replace(/\\/g, "").toLowerCase();
          st.filters.push((r) => String(r[c]).toLowerCase().includes(needle));
          return api;
        },
        insert: (v: Row) => ((st.insert = v), api),
        update: (v: Row) => ((st.update = v), api),
        single: () => ((st.single = true), Promise.resolve(run())),
        maybeSingle: () => ((st.single = true), Promise.resolve(run())),
        then: (res: any, rej: any) => Promise.resolve(run()).then(res, rej),
      };
      function run() {
        if (st.insert) {
          n += 1;
          const row = { id: `id${n}`, created_at: `2026-12-${String(n).padStart(2, "0")}`, ...st.insert };
          rows.push(row);
          return { data: row, error: null };
        }
        let out = rows.filter((r) => st.filters.every((f) => f(r)));
        if (st.update) {
          out.forEach((r) => Object.assign(r, st.update));
        }
        if (st.order) {
          const { c, asc } = st.order;
          out = [...out].sort((a, b) => (String(a[c]) > String(b[c]) ? 1 : -1) * (asc ? 1 : -1));
        }
        if (st.limit !== undefined) out = out.slice(0, st.limit);
        if (st.single) return { data: out[0] ?? null, error: null };
        return { data: out, error: null };
      }
      return api;
    },
  };
  return { db: db as unknown as Db, tables };
}

const tool = (name: string) => crmTools.find((t) => t.name === name)!;
const ctx = (db: Db, owner: string | null = "owner-a") => ({ app: "crm", db, owner });

test("the three tools exist, and only add_contact is a write", () => {
  assert.deepEqual(crmTools.map((t) => t.name), ["list_contacts", "find_contact", "add_contact"]);
  assert.equal(tool("add_contact").write, true);
  assert.notEqual(tool("list_contacts").write, true);
  assert.notEqual(tool("find_contact").write, true);
});

test("list_contacts returns the newest first and caps the count", async () => {
  const { db } = fakeDb({
    contacts: [
      { name: "Ana", owner_id: "owner-a", created_at: "2026-01-01" },
      { name: "Ben", owner_id: "owner-a", created_at: "2026-02-01" },
    ],
  });
  const rows = (await tool("list_contacts").run({ limit: 1 }, ctx(db))) as { name: string }[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, "Ben");
  const capped = (await tool("list_contacts").run({ limit: 999 }, ctx(db))) as unknown[];
  assert.ok(capped.length <= 50);
});

test("find_contact matches part of a name, ignoring case", async () => {
  const { db } = fakeDb({ contacts: [{ name: "Ana Cruz", owner_id: "owner-a" }, { name: "Ben Lim", owner_id: "owner-a" }] });
  const rows = (await tool("find_contact").run({ query: "ana" }, ctx(db))) as { name: string }[];
  assert.deepEqual(rows.map((r) => r.name), ["Ana Cruz"]);
});

test("find_contact asks for a name when the query is empty", async () => {
  const { db } = fakeDb({ contacts: [{ name: "Ana", owner_id: "owner-a" }] });
  const r = (await tool("find_contact").run({ query: "   " }, ctx(db))) as { message: string };
  assert.match(r.message, /name/);
});

test("add_contact saves the contact for its owner, with optional fields left empty", async () => {
  const { db, tables } = fakeDb();
  const r = (await tool("add_contact").run({ name: "  Cy Tan  " }, ctx(db))) as { saved: { name: string; email: unknown; phone: unknown } };
  assert.equal(r.saved.name, "Cy Tan");
  assert.equal(r.saved.email, null);
  assert.equal(r.saved.phone, null);
  assert.equal(tables.contacts.length, 1);
  assert.equal(tables.contacts[0].owner_id, "owner-a");
});

test("add_contact refuses a missing name and a bad email, and saves nothing", async () => {
  const { db, tables } = fakeDb();
  const a = (await tool("add_contact").run({ name: "" }, ctx(db))) as { message: string };
  assert.match(a.message, /name/);
  const b = (await tool("add_contact").run({ name: "Dee", email: "not-an-email" }, ctx(db))) as { message: string };
  assert.match(b.message, /email/);
  assert.equal(tables.contacts?.length ?? 0, 0);
});

test("add_contact keeps a valid email", async () => {
  const { db } = fakeDb();
  const r = (await tool("add_contact").run({ name: "Eve", email: "eve@example.com", phone: "+63 900" }, ctx(db))) as { saved: { email: string; phone: string } };
  assert.equal(r.saved.email, "eve@example.com");
  assert.equal(r.saved.phone, "+63 900");
});

test("owner isolation: each person sees only their own contacts", async () => {
  const { db, tables } = fakeDb({
    contacts: [
      { name: "Ana (A's)", owner_id: "owner-a", created_at: "2026-01-01" },
      { name: "Ben (B's)", owner_id: "owner-b", created_at: "2026-01-02" },
    ],
  });
  const aList = (await tool("list_contacts").run({}, ctx(db, "owner-a"))) as { name: string }[];
  assert.deepEqual(aList.map((r) => r.name), ["Ana (A's)"]);
  const bFind = (await tool("find_contact").run({ query: "A's" }, ctx(db, "owner-b"))) as unknown[];
  assert.equal(bFind.length, 0);
  await tool("add_contact").run({ name: "Cy from B" }, ctx(db, "owner-b"));
  const aFind = (await tool("find_contact").run({ query: "Cy" }, ctx(db, "owner-a"))) as unknown[];
  assert.equal(aFind.length, 0);
  assert.equal(tables.contacts.find((r) => r.name === "Cy from B")!.owner_id, "owner-b");
});

test("with no owner (a shared key), every tool refuses and touches nothing", async () => {
  const { db, tables } = fakeDb({ contacts: [{ name: "Ana", owner_id: "owner-a" }] });
  for (const name of ["list_contacts", "find_contact"]) {
    const r = (await tool(name).run({ query: "Ana" }, ctx(db, null))) as { message: string };
    assert.match(r.message, /not linked/);
  }
  const added = (await tool("add_contact").run({ name: "Dee" }, ctx(db, null))) as { message: string };
  assert.match(added.message, /not linked/);
  assert.equal(tables.contacts.length, 1);
});

test("hashKey is deterministic and never equals the key", () => {
  const h = hashKey("crm_example");
  assert.equal(h, hashKey("crm_example"));
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, "crm_example");
});

test("createKey stores only the hash, and the key finds its owner", async () => {
  const { db, tables } = fakeDb();
  const made = await createKey(db, "ana@example.com", "laptop");
  assert.match(made.key, /^crm_[A-Za-z0-9_-]{40,}$/);
  const stored = tables.crm_api_keys[0];
  assert.equal(stored.key_hash, hashKey(made.key));
  assert.ok(!Object.values(stored).includes(made.key), "the raw key must not be stored");
  assert.deepEqual(await ownerForKey(db, made.key), { owner: "ana@example.com" });
});

test("an unknown, malformed or empty key finds no owner", async () => {
  const { db } = fakeDb();
  await createKey(db, "ana@example.com");
  assert.equal(await ownerForKey(db, "crm_not-a-real-key"), null);
  assert.equal(await ownerForKey(db, "wrong-prefix"), null);
  assert.equal(await ownerForKey(db, ""), null);
});

test("a revoked key stops working, and listing never shows the key", async () => {
  const { db } = fakeDb();
  const made = await createKey(db, "ana@example.com", "old phone");
  assert.equal(await revokeKey(db, made.id), true);
  assert.equal(await ownerForKey(db, made.key), null);
  assert.equal(await revokeKey(db, made.id), false, "revoking twice reports nothing active");
  const rows = await listKeys(db, "ana@example.com");
  assert.equal(rows.length, 1);
  assert.ok(rows[0].revoked_at);
  assert.ok(!JSON.stringify(rows).includes(made.key));
});

test("one person's keys do not sign in as another person", async () => {
  const { db } = fakeDb();
  const a = await createKey(db, "owner-a");
  const b = await createKey(db, "owner-b");
  assert.deepEqual(await ownerForKey(db, a.key), { owner: "owner-a" });
  assert.deepEqual(await ownerForKey(db, b.key), { owner: "owner-b" });
});

test("a person can revoke only their own key", async () => {
  const { db } = fakeDb();
  const a = await createKey(db, "owner-a");
  assert.equal(await revokeKey(db, a.id, "owner-b"), false, "another person cannot revoke it");
  assert.deepEqual(await ownerForKey(db, a.key), { owner: "owner-a" }, "the key still works");
  assert.equal(await revokeKey(db, a.id, "owner-a"), true, "the owner can revoke it");
  assert.equal(await ownerForKey(db, a.key), null);
});
