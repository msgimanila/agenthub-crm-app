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
        range?: [number, number];
        head?: boolean;
      };
      const st: St = { filters: [] };
      const api: any = {
        select: (_c?: string, o?: { head?: boolean }) => ((st.head = o?.head === true), api),
        range: (from: number, to: number) => ((st.range = [from, to]), api),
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
        if (st.insert && Array.isArray(st.insert)) {
          const added = st.insert.map((v: Row) => {
            n += 1;
            const row = { id: `id${n}`, created_at: `2026-12-${String(n).padStart(2, "0")}`, ...v };
            rows.push(row);
            return row;
          });
          return { data: added, error: null };
        }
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
        if (st.range) out = out.slice(st.range[0], st.range[1] + 1);
        if (st.head) return { data: null, count: out.length, error: null };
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

test("the four tools exist, and only the adding tools are writes", () => {
  assert.deepEqual(crmTools.map((t) => t.name), [
    "list_contacts", "find_contact", "add_contact", "import_contacts", "list_categories", "set_category", "tag_contacts", "get_contact", "update_contact", "count_contacts",
  ]);
  assert.equal(tool("add_contact").write, true);
  assert.equal(tool("import_contacts").write, true);
  assert.equal(tool("set_category").write, true);
  assert.equal(tool("tag_contacts").write, true);
  assert.notEqual(tool("list_categories").write, true);
  assert.equal(tool("update_contact").write, true);
  assert.notEqual(tool("get_contact").write, true);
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

test("import_contacts saves valid contacts for the owner and reports the rest", async () => {
  const { db, tables } = fakeDb();
  const r = (await tool("import_contacts").run(
    { contacts: [{ name: "Ana Lee", email: "ana@example.com", tags: ["VIP", "client"] }, { name: "Bob", email: "nope" }, { name: "Cy" }] },
    ctx(db),
  )) as { imported: number; skipped: { item: number }[] };
  assert.equal(r.imported, 2);
  assert.equal(r.skipped.length, 1);
  assert.equal(r.skipped[0].item, 2);
  assert.equal(tables.contacts.length, 2);
  assert.ok(tables.contacts.every((c) => c.owner_id === "owner-a"));
  assert.deepEqual(tables.contacts[0].tags, ["vip", "client"]);
});

test("import_contacts refuses a list longer than the admin's limit and saves nothing", async () => {
  const { db, tables } = fakeDb();
  const before = process.env.AGENT_IMPORT_MAX_ROWS;
  process.env.AGENT_IMPORT_MAX_ROWS = "2";
  try {
    const r = (await tool("import_contacts").run(
      { contacts: [{ name: "A" }, { name: "B" }, { name: "C" }] },
      ctx(db),
    )) as { message: string };
    assert.match(r.message, /limited to 2 contacts/);
    assert.equal(tables.contacts?.length ?? 0, 0);
  } finally {
    if (before === undefined) delete process.env.AGENT_IMPORT_MAX_ROWS;
    else process.env.AGENT_IMPORT_MAX_ROWS = before;
  }
});

test("import_contacts with no owner, or an empty list, saves nothing", async () => {
  const { db, tables } = fakeDb();
  const none = (await tool("import_contacts").run({ contacts: [{ name: "A" }] }, ctx(db, null))) as { message: string };
  assert.match(none.message, /not linked to a person/);
  const empty = (await tool("import_contacts").run({ contacts: [] }, ctx(db))) as { message: string };
  assert.match(empty.message, /Give a list/);
  assert.equal(tables.contacts?.length ?? 0, 0);
});

test("import_contacts reports counts and warnings for missing or repeated details", async () => {
  const { db } = fakeDb();
  const r = (await tool("import_contacts").run(
    { contacts: [{ name: "Ana", email: "ana@example.com", phone: "5551234" }, { name: "Bob" }, { name: "Cy", email: "ana@example.com" }] },
    ctx(db),
  )) as { imported: number; summary: { received: number; without_email: number; without_phone: number }; warnings: { item: number }[] };
  assert.equal(r.imported, 3);
  assert.deepEqual(r.summary, { received: 3, without_email: 1, without_phone: 2 });
  assert.ok(r.warnings.some((w) => w.item === 2));
  assert.ok(r.warnings.some((w) => w.item === 3));
});

const CAT_A = "11111111-1111-4111-8111-111111111111";
const CAT_B = "22222222-2222-4222-8222-222222222222";

test("set_category changes only the owner's contacts and reports ids it could not find", async () => {
  const { db, tables } = fakeDb({
    contacts: [
      { id: CAT_A, owner_id: "owner-a", name: "Ana", category: null, tags: [] },
      { id: CAT_B, owner_id: "owner-b", name: "Bob", category: null, tags: [] },
    ],
  });
  const r = (await tool("set_category").run({ contact_ids: [CAT_A, CAT_B], category: "Customer" }, ctx(db))) as {
    category: string; updated: number; not_found: string[];
  };
  assert.equal(r.category, "customer");
  assert.equal(r.updated, 1);
  assert.deepEqual(r.not_found, [CAT_B]);
  assert.equal(tables.contacts[0].category, "customer");
  assert.equal(tables.contacts[1].category, null);
});

test("set_category with an empty category removes it", async () => {
  const { db, tables } = fakeDb({ contacts: [{ id: CAT_A, owner_id: "owner-a", name: "Ana", category: "lead", tags: [] }] });
  await tool("set_category").run({ contact_ids: [CAT_A], category: "" }, ctx(db));
  assert.equal(tables.contacts[0].category, null);
});

test("tag_contacts adds and removes tags for the owner's contacts", async () => {
  const { db, tables } = fakeDb({
    contacts: [{ id: CAT_A, owner_id: "owner-a", name: "Ana", tags: ["vip", "old"] }],
  });
  const r = (await tool("tag_contacts").run(
    { contact_ids: [CAT_A], add: ["Client"], remove: ["old"] },
    ctx(db),
  )) as { updated: number };
  assert.equal(r.updated, 1);
  assert.deepEqual(tables.contacts[0].tags, ["vip", "client"]);
});

test("list_categories counts contacts per category and list_contacts can filter by it", async () => {
  const { db } = fakeDb({
    contacts: [
      { id: "c1", owner_id: "owner-a", name: "Ana", category: "customer", tags: [] },
      { id: "c2", owner_id: "owner-a", name: "Bob", category: "customer", tags: [] },
      { id: "c3", owner_id: "owner-a", name: "Cy", category: "lead", tags: [] },
      { id: "c4", owner_id: "owner-b", name: "Di", category: "customer", tags: [] },
    ],
  });
  const cats = (await tool("list_categories").run({}, ctx(db))) as { categories: { name: string; count: number }[] };
  assert.deepEqual(cats.categories, [{ name: "customer", count: 2 }, { name: "lead", count: 1 }]);
  const filtered = (await tool("list_contacts").run({ category: "lead" }, ctx(db))) as { name: string }[];
  assert.deepEqual(filtered.map((c) => c.name), ["Cy"]);
});

test("category and tag tools refuse with no owner and change nothing", async () => {
  const { db, tables } = fakeDb({ contacts: [{ id: CAT_A, owner_id: "owner-a", name: "Ana", category: null, tags: [] }] });
  const r = (await tool("set_category").run({ contact_ids: [CAT_A], category: "x" }, ctx(db, null))) as { message: string };
  assert.match(r.message, /not linked to a person/);
  assert.equal(tables.contacts[0].category, null);
});

const DETAIL_ID = "33333333-3333-4333-8333-333333333333";
const detailRow = () => ({
  id: DETAIL_ID, owner_id: "owner-a", created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
  name: "Ana Lee", first_name: "Ana", email: "ana@example.com", phone: null, whatsapp: null, telegram: null,
  website: null, company: "Acme", job_title: null, street: null, city: "Makati", region: null, postal_code: null,
  country: null, category: "lead", notes: null, tags: ["vip"], lead_score: 40, source: "expo", summary: null,
  social: {}, purchases: [],
});

test("get_contact returns every detail for the owner, and nothing for another owner", async () => {
  const { db } = fakeDb({ contacts: [detailRow()] });
  const r = (await tool("get_contact").run({ contact_id: DETAIL_ID }, ctx(db))) as { contact: { lead_score: number; city: string } };
  assert.equal(r.contact.lead_score, 40);
  assert.equal(r.contact.city, "Makati");
  const other = (await tool("get_contact").run({ contact_id: DETAIL_ID }, ctx(db, "owner-b"))) as { message: string };
  assert.match(other.message, /No contact with that id/);
});

test("update_contact changes only the fields given and keeps the rest", async () => {
  const { db, tables } = fakeDb({ contacts: [detailRow()] });
  const r = (await tool("update_contact").run(
    {
      contact_id: DETAIL_ID,
      lead_score: 80,
      source: "",
      tags: ["client", "VIP"],
      social: { linkedin: "https://linkedin.com/in/ana" },
      purchases: [{ date: "2026-01-15", item: "Premium plan", amount: 1500 }],
    },
    ctx(db),
  )) as { updated: boolean };
  assert.equal(r.updated, true);
  const row = tables.contacts[0];
  assert.equal(row.lead_score, 80);
  assert.equal(row.source, null);
  assert.equal(row.name, "Ana Lee");
  assert.equal(row.city, "Makati");
  assert.deepEqual(row.tags, ["client", "vip"]);
  assert.deepEqual(row.social, { linkedin: "https://linkedin.com/in/ana" });
  assert.deepEqual(row.purchases, [{ date: "2026-01-15", item: "Premium plan", amount: 1500 }]);
});

test("update_contact refuses a bad value and changes nothing", async () => {
  const { db, tables } = fakeDb({ contacts: [detailRow()] });
  const r = (await tool("update_contact").run({ contact_id: DETAIL_ID, lead_score: 150 }, ctx(db))) as { message: string };
  assert.match(r.message, /Lead score must be a whole number/);
  assert.equal(tables.contacts[0].lead_score, 40);
  const none = (await tool("update_contact").run({ contact_id: DETAIL_ID, lead_score: 10 }, ctx(db, null))) as { message: string };
  assert.match(none.message, /not linked to a person/);
});

test("count_contacts returns the real total, not the number of rows shown", async () => {
  const many = Array.from({ length: 120 }, (_, i) => ({ id: `c${i}`, owner_id: "owner-a", name: `Lead ${i}`, category: i % 2 ? "lead" : "customer", tags: [] }));
  const { db } = fakeDb({ contacts: [...many, { id: "x", owner_id: "owner-b", name: "Other", category: null, tags: [] }] });
  const all = (await tool("count_contacts").run({}, ctx(db))) as { total: number; filtered: boolean };
  assert.equal(all.total, 120);
  assert.equal(all.filtered, false);
  const leads = (await tool("count_contacts").run({ category: "lead" }, ctx(db))) as { total: number };
  assert.equal(leads.total, 60);
});

test("list_contacts pages through all contacts with offset", async () => {
  const many = Array.from({ length: 120 }, (_, i) => ({ id: `c${i}`, owner_id: "owner-a", name: `Lead ${i}`, created_at: `2026-01-${String(i + 1).padStart(3, "0")}`, tags: [] }));
  const { db } = fakeDb({ contacts: many });
  const last = (await tool("list_contacts").run({ limit: 50, offset: 100 }, ctx(db))) as unknown[];
  assert.equal(last.length, 20);
  const first = (await tool("list_contacts").run({ limit: 50 }, ctx(db))) as unknown[];
  assert.equal(first.length, 50);
});
