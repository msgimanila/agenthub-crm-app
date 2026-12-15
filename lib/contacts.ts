// Contacts: validation, categories and tags, CSV import and export, and owner-scoped database access.
// Only relative imports here, so the tests can run with plain Node.

import { parseCsv, toCsv } from "./csv.ts";

export type Db = { from: (table: string) => any };

export const FIELD_KEYS = [
  "name", "email", "phone", "company", "job_title", "website",
  "street", "city", "region", "postal_code", "country", "category", "notes", "tags",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

const TEXT_KEYS = [
  "name", "phone", "company", "job_title", "street",
  "city", "region", "postal_code", "country", "category", "notes",
] as const;

const LIMITS: Record<(typeof TEXT_KEYS)[number], number> = {
  name: 200, phone: 40, company: 200, job_title: 200, street: 200,
  city: 100, region: 100, postal_code: 20, country: 100, category: 50, notes: 5000,
};

const LABELS: Record<(typeof TEXT_KEYS)[number], string> = {
  name: "Name", phone: "Phone", company: "Company", job_title: "Job title", street: "Street",
  city: "City", region: "Region or state", postal_code: "Postal code", country: "Country",
  category: "Category", notes: "Notes",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-.\s]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 30;
export const MAX_IMPORT_ROWS = 2000;
export const MAX_BULK_IDS = 100;

export type ContactFields = {
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  job_title: string | null;
  website: string | null;
  street: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string | null;
  category: string | null;
  notes: string | null;
  tags: string[];
};

export type ContactRow = ContactFields & { id: string; created_at: string; lead_score: number | null };

export type Validated = { ok: true; value: ContactFields } | { ok: false; error: string };

const fail = (error: string): Validated => ({ ok: false, error });

/** Lowercases, trims and de-duplicates tags. Tags can be separated by commas or semicolons. */
export function normalizeTags(raw: string): string[] {
  return [...new Set(raw.split(/[,;]/).map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

/** A category is one group per contact. It is stored lowercase with single spaces, and empty means none. */
export function normalizeCategory(raw: string | null | undefined): string | null {
  const v = (raw ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  return v || null;
}

/** Checks one contact. Empty optional fields become null. Returns the cleaned values or a message for the person. */
export function validateContact(raw: Partial<Record<FieldKey, string>>): Validated {
  const get = (key: FieldKey) => (raw[key] ?? "").trim();

  const name = get("name");
  if (!name) return fail("Name is required.");

  const text: Record<string, string | null> = {};
  for (const key of TEXT_KEYS) {
    const value = get(key);
    if (value.length > LIMITS[key]) {
      return fail(`${LABELS[key]} is too long (at most ${LIMITS[key]} characters).`);
    }
    text[key] = value || null;
  }
  if (text.phone && !PHONE_RE.test(text.phone)) {
    return fail("Phone can only contain digits, spaces and + ( ) - . characters.");
  }

  const email = get("email").toLowerCase();
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) {
    return fail("That email address does not look right.");
  }

  let website: string | null = null;
  const rawSite = get("website");
  if (rawSite) {
    if (rawSite.length > 300) return fail("Website is too long (at most 300 characters).");
    const candidate = /^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`;
    let valid = false;
    try {
      const url = new URL(candidate);
      valid = /^https?:$/.test(url.protocol) && url.hostname.includes(".");
    } catch {
      valid = false;
    }
    if (!valid) return fail("Website must be a valid web address, for example example.com.");
    website = candidate;
  }

  const tags = normalizeTags(get("tags"));
  if (tags.length > MAX_TAGS) return fail(`Use at most ${MAX_TAGS} tags.`);
  if (tags.some((t) => t.length > MAX_TAG_LENGTH)) {
    return fail(`Each tag can be at most ${MAX_TAG_LENGTH} characters.`);
  }

  return {
    ok: true,
    value: {
      name,
      email: email || null,
      phone: text.phone,
      company: text.company,
      job_title: text.job_title,
      website,
      street: text.street,
      city: text.city,
      region: text.region,
      postal_code: text.postal_code,
      country: text.country,
      category: normalizeCategory(text.category),
      notes: text.notes,
      tags,
    },
  };
}

// Header names people commonly use in their own spreadsheets, mapped to our fields.
const HEADER_ALIASES: Record<string, FieldKey> = {
  full_name: "name", contact_name: "name",
  title: "job_title", position: "job_title",
  organization: "company", organisation: "company",
  mobile: "phone", telephone: "phone",
  address: "street", street_address: "street",
  state: "region", province: "region",
  zip: "postal_code", zip_code: "postal_code", postcode: "postal_code", postal: "postal_code",
  tag: "tags", labels: "tags",
  group: "category", groups: "category",
};

function fieldFor(header: string): FieldKey | null {
  const h = header.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((FIELD_KEYS as readonly string[]).includes(h)) return h as FieldKey;
  return HEADER_ALIASES[h] ?? null;
}

export type ImportResult = {
  rows: ContactFields[];
  skipped: { row: number; error: string }[];
  error?: string;
};

/** Reads a CSV with a header row. Valid rows are returned; the others are reported by row number. */
export function parseImport(text: string): ImportResult {
  const table = parseCsv(text);
  if (table.length < 2) {
    return { rows: [], skipped: [], error: "The file needs a header row and at least one contact." };
  }
  const headers = table[0].map(fieldFor);
  if (!headers.includes("name")) {
    return { rows: [], skipped: [], error: "The first row needs a column called name." };
  }
  if (table.length - 1 > MAX_IMPORT_ROWS) {
    return { rows: [], skipped: [], error: `Import at most ${MAX_IMPORT_ROWS} contacts at a time.` };
  }

  const rows: ContactFields[] = [];
  const skipped: { row: number; error: string }[] = [];
  table.slice(1).forEach((cells, index) => {
    const raw: Partial<Record<FieldKey, string>> = {};
    headers.forEach((key, col) => {
      if (key) raw[key] = (cells[col] ?? "").trim();
    });
    const result = validateContact(raw);
    if (result.ok) rows.push(result.value);
    else skipped.push({ row: index + 1, error: result.error });
  });
  return { rows, skipped };
}

export const EXPORT_COLUMNS = [
  "name", "email", "phone", "company", "job_title", "website",
  "street", "city", "region", "postal_code", "country", "category", "notes", "tags",
] as const;

/**
 * Spreadsheet apps run a cell that starts with = - @ or a tab as a formula.
 * Such cells get a leading apostrophe. Phone numbers like +63 are left alone.
 */
const safeCell = (v: string) => {
  const risky = /^[=\-@\t\r]/.test(v) || (/^\+/.test(v) && !/^\+[0-9\s()\-.]*$/.test(v));
  return risky ? `'${v}` : v;
};

export function contactsToCsv(rows: ContactRow[]): string {
  const body = rows.map((r) =>
    EXPORT_COLUMNS.map((col) => {
      const v = r[col];
      return safeCell(Array.isArray(v) ? v.join("; ") : (v ?? ""));
    }),
  );
  return toCsv([[...EXPORT_COLUMNS], ...body]);
}

// ---- Agent input helpers ----

/** Checks a list of contact ids from the agent. Each must be a real id, and there is a limit per request. */
export function parseContactIds(value: unknown): { ids: string[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { error: "Give the ids of the contacts to change, from find_contact or list_contacts." };
  }
  const unique = [...new Set(value.map((v) => String(v).trim()))];
  if (unique.length > MAX_BULK_IDS) {
    return { error: `Change at most ${MAX_BULK_IDS} contacts per request. Split the list and try again.` };
  }
  if (unique.some((id) => !UUID_RE.test(id))) {
    return { error: "One of the contact ids is not valid. Use the ids returned by find_contact or list_contacts." };
  }
  return { ids: unique };
}

// ---- Agent imports ----

export const DEFAULT_AGENT_IMPORT_LIMIT = 25;
export const MAX_AGENT_IMPORT_LIMIT = 500;

/**
 * How many contacts the agent may add in one request. The admin sets AGENT_IMPORT_MAX_ROWS on the host.
 * A missing or invalid value falls back to the default, and the largest allowed value is MAX_AGENT_IMPORT_LIMIT.
 */
export function agentImportLimit(raw: string | undefined): number {
  const n = Math.floor(Number(raw));
  if (!raw || !Number.isFinite(n) || n < 1) return DEFAULT_AGENT_IMPORT_LIMIT;
  return Math.min(n, MAX_AGENT_IMPORT_LIMIT);
}

/** Picks the known fields from one item the agent sent. Lists (such as tags) are joined with semicolons. */
export function rawFromAgent(item: unknown): Partial<Record<FieldKey, string>> {
  const out: Partial<Record<FieldKey, string>> = {};
  if (typeof item !== "object" || item === null) return out;
  const source = item as Record<string, unknown>;
  for (const key of FIELD_KEYS) {
    const v = source[key];
    if (v === undefined || v === null) continue;
    out[key] = Array.isArray(v) ? v.map(String).join(";") : String(v);
  }
  return out;
}

// ---- Import review: warnings that don't stop the import ----

export type ImportWarning = { item: number; warning: string };

/**
 * Looks at the contacts that will be saved and notes gaps and repeats: a missing email or phone,
 * and an email that appears more than once in the same list. The contacts are still imported.
 */
export function reviewImport(entries: { item: number; value: ContactFields }[]): ImportWarning[] {
  const warnings: ImportWarning[] = [];
  const firstItemForEmail = new Map<string, number>();
  for (const { item, value } of entries) {
    if (!value.email) warnings.push({ item, warning: `${value.name} has no email.` });
    if (!value.phone) warnings.push({ item, warning: `${value.name} has no phone.` });
    if (value.email) {
      const first = firstItemForEmail.get(value.email);
      if (first !== undefined) {
        warnings.push({ item, warning: `${value.email} is also in item ${first} of this list.` });
      } else {
        firstItemForEmail.set(value.email, item);
      }
    }
  }
  return warnings;
}

// ---- Database (always scoped to the owner) ----

const COLUMNS =
  "id,created_at,lead_score,name,email,phone,company,job_title,website,street,city,region,postal_code,country,category,notes,tags";

export async function listContacts(
  db: Db,
  owner: string,
  opts: { q?: string; tag?: string; category?: string; limit?: number } = {},
): Promise<ContactRow[]> {
  let query = db
    .from("contacts")
    .select(COLUMNS)
    .eq("owner_id", owner.trim())
    .order("name", { ascending: true })
    .limit(Math.min(opts.limit ?? 200, 500));

  // Remove characters that have a meaning in PostgREST filters or LIKE patterns.
  const term = (opts.q ?? "").replace(/[,()*%\\_"]/g, " ").trim().slice(0, 100);
  if (term) {
    query = query.or(
      `name.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*,company.ilike.*${term}*,city.ilike.*${term}*`,
    );
  }
  const tag = normalizeTags(opts.tag ?? "")[0];
  if (tag) query = query.contains("tags", [tag]);
  const category = normalizeCategory(opts.category);
  if (category) query = query.eq("category", category);

  const { data, error } = await query;
  if (error) throw error;
  return data as ContactRow[];
}

export async function createContact(db: Db, owner: string, c: ContactFields): Promise<string> {
  const { data, error } = await db
    .from("contacts")
    .insert({ owner_id: owner.trim(), ...c })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Returns false when no contact of this owner matched, so nothing is deleted from anyone else's list. */
export async function deleteContact(db: Db, owner: string, id: string): Promise<boolean> {
  const { data, error } = await db
    .from("contacts")
    .delete()
    .eq("owner_id", owner.trim())
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** Inserts in batches of 500. A failure part way leaves the earlier batches saved. */
export async function importContacts(db: Db, owner: string, rows: ContactFields[]): Promise<number> {
  let count = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((r) => ({ owner_id: owner.trim(), ...r }));
    const { data, error } = await db.from("contacts").insert(chunk).select("id");
    if (error) throw error;
    count += data.length;
  }
  return count;
}

export type BulkResult = { updated: string[]; notFound: string[]; overTagLimit: string[] };

/** Sets (or clears, with null) the category of the listed contacts. Only the owner's contacts change. */
export async function setCategory(db: Db, owner: string, ids: string[], category: string | null): Promise<BulkResult> {
  const result: BulkResult = { updated: [], notFound: [], overTagLimit: [] };
  for (const id of ids) {
    const { data, error } = await db
      .from("contacts")
      .update({ category })
      .eq("owner_id", owner.trim())
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    (data ? result.updated : result.notFound).push(id);
  }
  return result;
}

/** Adds and removes tags on the listed contacts. A contact that would go over the tag limit is left as it was. */
export async function tagContacts(
  db: Db,
  owner: string,
  ids: string[],
  add: string[],
  remove: string[],
): Promise<BulkResult> {
  const result: BulkResult = { updated: [], notFound: [], overTagLimit: [] };
  const drop = new Set(remove);
  for (const id of ids) {
    const { data: row, error } = await db
      .from("contacts")
      .select("id,tags")
      .eq("owner_id", owner.trim())
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!row) {
      result.notFound.push(id);
      continue;
    }
    const tags = [...new Set([...((row.tags ?? []) as string[]).filter((t) => !drop.has(t)), ...add])];
    if (tags.length > MAX_TAGS) {
      result.overTagLimit.push(id);
      continue;
    }
    const { error: updateError } = await db
      .from("contacts")
      .update({ tags })
      .eq("owner_id", owner.trim())
      .eq("id", id);
    if (updateError) throw updateError;
    result.updated.push(id);
  }
  return result;
}

/** The categories in use, with how many contacts are in each. */
export async function listCategories(db: Db, owner: string): Promise<{ name: string; count: number }[]> {
  const { data, error } = await db
    .from("contacts")
    .select("category")
    .eq("owner_id", owner.trim())
    .limit(5000);
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const row of data as { category: string | null }[]) {
    if (row.category) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function allTags(db: Db, owner: string): Promise<string[]> {
  const { data, error } = await db
    .from("contacts")
    .select("tags")
    .eq("owner_id", owner.trim())
    .limit(5000);
  if (error) throw error;
  const set = new Set<string>();
  for (const row of data as { tags: string[] | null }[]) {
    for (const t of row.tags ?? []) set.add(t);
  }
  return [...set].sort();
}

export async function exportContacts(db: Db, owner: string): Promise<ContactRow[]> {
  const { data, error } = await db
    .from("contacts")
    .select(COLUMNS)
    .eq("owner_id", owner.trim())
    .order("name", { ascending: true })
    .limit(10000);
  if (error) throw error;
  return data as ContactRow[];
}

// ---- Pagination ----

export const PAGE_SIZE = 25;

/** Works out which rows a page shows. A page past the end is moved to the last page. */
export function pageWindow(total: number, requested: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const n = Number.isFinite(requested) ? Math.floor(requested) : 1;
  const page = Math.min(Math.max(n, 1), pageCount);
  const offset = (page - 1) * pageSize;
  return {
    page,
    pageCount,
    offset,
    from: total === 0 ? 0 : offset + 1,
    to: Math.min(offset + pageSize, total),
  };
}

function applyContactFilters(query: any, opts: { q?: string; tag?: string; category?: string }) {
  let q = query;
  const term = (opts.q ?? "").replace(/[,()*%\\_"]/g, " ").trim().slice(0, 100);
  if (term) {
    q = q.or(
      `name.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*,company.ilike.*${term}*,city.ilike.*${term}*`,
    );
  }
  const tag = normalizeTags(opts.tag ?? "")[0];
  if (tag) q = q.contains("tags", [tag]);
  const category = normalizeCategory(opts.category);
  if (category) q = q.eq("category", category);
  return q;
}

/** One page of the owner's contacts, with the total so the page can show Previous and Next. */
export async function listContactsPage(
  db: Db,
  owner: string,
  opts: { q?: string; tag?: string; category?: string; page?: number; pageSize?: number } = {},
) {
  const pageSize = Math.min(Math.max(opts.pageSize ?? PAGE_SIZE, 1), 100);

  const countQuery = applyContactFilters(
    db.from("contacts").select("id", { count: "exact", head: true }).eq("owner_id", owner.trim()),
    opts,
  );
  const { count, error: countError } = await countQuery;
  if (countError) throw countError;
  const total = count ?? 0;

  const window = pageWindow(total, opts.page ?? 1, pageSize);
  const rowsQuery = applyContactFilters(
    db
      .from("contacts")
      .select(COLUMNS)
      .eq("owner_id", owner.trim())
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(window.offset, window.offset + pageSize - 1),
    opts,
  );
  const { data, error } = await rowsQuery;
  if (error) throw error;

  return { rows: data as ContactRow[], total, pageSize, ...window };
}

// ---- Contact details (view and edit) ----

import type { DetailFields } from "./contact-details.ts";

export type ContactRecord = ContactRow & DetailFields & { updated_at: string | null };

const DETAIL_COLUMNS = `${COLUMNS},updated_at,first_name,lead_score,source,summary,whatsapp,telegram,social,purchases`;

export async function getContact(db: Db, owner: string, id: string): Promise<ContactRecord | null> {
  const { data, error } = await db
    .from("contacts")
    .select(DETAIL_COLUMNS)
    .eq("owner_id", owner.trim())
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as ContactRecord | null) ?? null;
}

/** Saves every field of one contact. Returns false if the contact is not the owner's. */
export async function updateContact(
  db: Db,
  owner: string,
  id: string,
  fields: ContactFields & DetailFields,
): Promise<boolean> {
  const { data, error } = await db
    .from("contacts")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("owner_id", owner.trim())
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** The number of contacts that match, with the same search and filters as the list. */
export async function countContacts(
  db: Db,
  owner: string,
  opts: { q?: string; tag?: string; category?: string } = {},
): Promise<number> {
  const { count, error } = await applyContactFilters(
    db.from("contacts").select("id", { count: "exact", head: true }).eq("owner_id", owner.trim()),
    opts,
  );
  if (error) throw error;
  return count ?? 0;
}
