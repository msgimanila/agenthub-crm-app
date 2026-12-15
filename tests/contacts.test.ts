import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agentImportLimit, normalizeCategory, normalizeTags, parseContactIds, parseImport, rawFromAgent, reviewImport, validateContact, pageWindow,
} from "../lib/contacts.ts";

test("requires a name", () => {
  assert.equal(validateContact({ name: "   " }).ok, false);
});

test("cleans and normalizes a full contact", () => {
  const r = validateContact({
    name: " Ana Lee ",
    email: "Ana@Example.com",
    website: "example.com",
    tags: "VIP; client, vip",
    postal_code: "1200",
  });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.name, "Ana Lee");
  assert.equal(r.value.email, "ana@example.com");
  assert.equal(r.value.website, "https://example.com");
  assert.deepEqual(r.value.tags, ["vip", "client"]);
  assert.equal(r.value.phone, null);
});

test("rejects a bad email, phone or website", () => {
  assert.equal(validateContact({ name: "A", email: "nope" }).ok, false);
  assert.equal(validateContact({ name: "A", phone: "call me" }).ok, false);
  assert.equal(validateContact({ name: "A", website: "not a site" }).ok, false);
});

test("rejects names and tag lists that are too long", () => {
  assert.equal(validateContact({ name: "x".repeat(201) }).ok, false);
  const many = Array.from({ length: 21 }, (_, i) => `t${i}`).join(",");
  assert.equal(validateContact({ name: "A", tags: many }).ok, false);
});

test("normalizeTags lowercases and removes duplicates", () => {
  assert.deepEqual(normalizeTags("Vip, vip ; Lead,"), ["vip", "lead"]);
});

test("imports valid rows and reports bad ones by row number", () => {
  const csv = "Full Name,Email,Title,Tags\nAna Lee,ana@example.com,Engineer,vip;client\nBob,not-an-email,,\n";
  const r = parseImport(csv);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].name, "Ana Lee");
  assert.equal(r.rows[0].job_title, "Engineer");
  assert.deepEqual(r.rows[0].tags, ["vip", "client"]);
  assert.equal(r.skipped.length, 1);
  assert.equal(r.skipped[0].row, 2);
});

test("reports a missing name column or an empty file", () => {
  assert.ok(parseImport("email\nana@example.com\n").error);
  assert.ok(parseImport("").error);
});

test("agentImportLimit uses the admin's value, with a default and a ceiling", () => {
  assert.equal(agentImportLimit(undefined), 25);
  assert.equal(agentImportLimit(""), 25);
  assert.equal(agentImportLimit("abc"), 25);
  assert.equal(agentImportLimit("0"), 25);
  assert.equal(agentImportLimit("10"), 10);
  assert.equal(agentImportLimit("9999"), 500);
});

test("rawFromAgent keeps known fields and joins tag lists", () => {
  const raw = rawFromAgent({ name: "Ana", phone: 5551234, tags: ["vip", "client"], unknown: "x" });
  assert.deepEqual(raw, { name: "Ana", phone: "5551234", tags: "vip;client" });
  assert.deepEqual(rawFromAgent("not an object"), {});
});

test("reviewImport warns about missing email or phone and repeated emails", () => {
  const v = (name: string, email: string | null, phone: string | null) => ({
    name, email, phone, company: null, job_title: null, website: null, street: null, city: null,
    region: null, postal_code: null, country: null, category: null, notes: null, tags: [],
  });
  const warnings = reviewImport([
    { item: 1, value: v("Ana", "ana@example.com", "5551234") },
    { item: 2, value: v("Bob", null, "5559999") },
    { item: 3, value: v("Cy", "ana@example.com", null) },
  ]);
  assert.deepEqual(warnings.map((w) => w.item), [2, 3, 3]);
  assert.match(warnings[0].warning, /Bob has no email/);
  assert.match(warnings[1].warning, /Cy has no phone/);
  assert.match(warnings[2].warning, /ana@example.com is also in item 1/);
});

test("categories are lowercase, single-spaced and limited to 50 characters", () => {
  assert.equal(normalizeCategory("  Big   Customer "), "big customer");
  assert.equal(normalizeCategory("   "), null);
  const r = validateContact({ name: "Ana", category: "Customer" });
  assert.equal(r.ok && r.value.category, "customer");
  assert.equal(validateContact({ name: "Ana", category: "x".repeat(51) }).ok, false);
});

test("import reads a group column as the category", () => {
  const r = parseImport("name,group\nAna,Lead\n");
  assert.equal(r.rows[0].category, "lead");
});

test("parseContactIds accepts real ids and refuses bad or too many ones", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assert.deepEqual(parseContactIds([id, id]), { ids: [id] });
  assert.ok("error" in parseContactIds(["not-an-id"]));
  assert.ok("error" in parseContactIds([]));
  const many = Array.from({ length: 101 }, (_, i) => `11111111-2222-3333-4444-${String(i).padStart(12, "0")}`);
  assert.ok("error" in parseContactIds(many));
});

test("pageWindow gives the rows for a page and moves a page past the end to the last one", () => {
  assert.deepEqual(pageWindow(60, 2, 25), { page: 2, pageCount: 3, offset: 25, from: 26, to: 50 });
  assert.deepEqual(pageWindow(60, 9, 25), { page: 3, pageCount: 3, offset: 50, from: 51, to: 60 });
  assert.deepEqual(pageWindow(0, 1, 25), { page: 1, pageCount: 1, offset: 0, from: 0, to: 0 });
  assert.equal(pageWindow(60, Number.NaN, 25).page, 1);
  assert.equal(pageWindow(60, -4, 25).page, 1);
});

test("parsePurchases reads date, item and amount, and reports bad lines", async () => {
  const { parsePurchases } = await import("../lib/contact-details.ts");
  const ok = parsePurchases("2026-01-15 | Premium plan | 1,500\nStarter kit | 250\nSample");
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.deepEqual(ok.value, [
    { date: "2026-01-15", item: "Premium plan", amount: 1500 },
    { date: null, item: "Starter kit", amount: 250 },
    { date: null, item: "Sample", amount: null },
  ]);
  assert.equal(parsePurchases("15/01/2026 | Plan | 10").ok, false);
  assert.equal(parsePurchases("2026-01-15 | Plan | ten").ok, false);
  assert.equal(parsePurchases("2026-01-15 | | 10").ok, false);
});

test("parseDetails checks the lead score and keeps social accounts", async () => {
  const { parseDetails } = await import("../lib/contact-details.ts");
  const r = parseDetails({ lead_score: "72", first_name: " Ana ", social_linkedin: "https://linkedin.com/in/ana", telegram: "" });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.lead_score, 72);
  assert.equal(r.value.first_name, "Ana");
  assert.equal(r.value.telegram, null);
  assert.deepEqual(r.value.social, { linkedin: "https://linkedin.com/in/ana" });
  assert.equal(parseDetails({ lead_score: "101" }).ok, false);
  assert.equal(parseDetails({ lead_score: "7.5" }).ok, false);
  assert.equal(parseDetails({ lead_score: "" }).ok, true);
});
