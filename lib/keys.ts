import { createHash, randomBytes } from "node:crypto";

// Per-person keys for the CRM. Each key belongs to one owner (one person). Only a SHA-256 hash of a key
// is stored; the key itself is shown once, when it is created, and cannot be recovered afterwards.

export type KeyDb = { from: (table: string) => any };

const PREFIX = "crm_";

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function newKey(): string {
  return PREFIX + randomBytes(32).toString("base64url");
}

/** Makes a key for an owner. Returns the key once; only its hash is saved. */
export async function createKey(db: KeyDb, owner: string, label = ""): Promise<{ id: string; key: string }> {
  const who = owner.trim();
  if (!who) throw new Error("An owner id is needed, for example the person's email.");
  const key = newKey();
  const { data, error } = await db
    .from("crm_api_keys")
    .insert({ owner_id: who, label: label.trim().slice(0, 100) || null, key_hash: hashKey(key) })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id as string, key };
}

/** Finds the owner for a presented key. Null when the key is unknown, revoked or malformed. */
export async function ownerForKey(db: KeyDb, key: string): Promise<{ owner: string } | null> {
  if (!key || !key.startsWith(PREFIX)) return null;
  const { data, error } = await db
    .from("crm_api_keys")
    .select("owner_id")
    .eq("key_hash", hashKey(key))
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw error;
  return data ? { owner: data.owner_id as string } : null;
}

/**
 * Revokes a key by its id. The key stops working at once. Returns false if no active key matched.
 * Pass the signed-in person's id as `owner`, so they can only revoke their own keys. Leave it out only for the admin script.
 */
export async function revokeKey(db: KeyDb, id: string, owner?: string): Promise<boolean> {
  let query = db
    .from("crm_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("revoked_at", null);
  if (owner !== undefined) query = query.eq("owner_id", owner.trim());
  const { data, error } = await query.select("id").maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** Lists an owner's keys (id, label, dates). Never the keys themselves. */
export async function listKeys(db: KeyDb, owner: string) {
  const { data, error } = await db
    .from("crm_api_keys")
    .select("id,label,created_at,revoked_at")
    .eq("owner_id", owner.trim())
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data as { id: string; label: string | null; created_at: string; revoked_at: string | null }[];
}
