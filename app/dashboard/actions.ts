"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  FIELD_KEYS,
  createContact,
  deleteContact,
  importContacts,
  parseImport,
  validateContact,
  type FieldKey,
} from "@/lib/contacts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Server actions accept request bodies up to 1 MB by default, and the form adds some overhead, so stay under that.
const MAX_IMPORT_BYTES = 900_000;

/** Sends the person back to the dashboard with a message. It throws to redirect, so never call it inside a try block. */
function back(params: Record<string, string>): never {
  const qs = new URLSearchParams(params).toString();
  redirect(qs ? `/dashboard?${qs}` : "/dashboard");
}

async function requireUser(): Promise<{ id: string }> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function addContactAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const raw: Partial<Record<FieldKey, string>> = {};
  for (const key of FIELD_KEYS) raw[key] = String(formData.get(key) ?? "");

  const result = validateContact(raw);
  if (!result.ok) back({ error: result.error });

  let saved = false;
  try {
    await createContact(getDb(), user.id, result.value);
    saved = true;
  } catch (err) {
    console.error("[contacts] create failed:", err instanceof Error ? err.message : "unknown");
  }
  if (!saved) back({ error: "The contact could not be saved. Try again." });

  revalidatePath("/dashboard");
  back({ msg: `Added ${result.value.name}.` });
}

export async function deleteContactAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id)) back({ error: "That contact could not be found." });

  let removed = false;
  try {
    removed = await deleteContact(getDb(), user.id, id);
  } catch (err) {
    console.error("[contacts] delete failed:", err instanceof Error ? err.message : "unknown");
    back({ error: "The contact could not be deleted. Try again." });
  }

  revalidatePath("/dashboard");
  back(removed ? { msg: "Contact deleted." } : { error: "That contact was already removed." });
}

export async function importContactsAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) back({ error: "Choose a CSV file to import." });
  if (file.size > MAX_IMPORT_BYTES) back({ error: "That file is larger than 900 KB. Split it and import the parts." });

  const parsed = parseImport(await file.text());
  if (parsed.error) back({ error: parsed.error });
  if (parsed.rows.length === 0) {
    const first = parsed.skipped[0];
    back({ error: first ? `No valid contacts. Row ${first.row}: ${first.error}` : "The file has no contacts." });
  }

  let imported = 0;
  try {
    imported = await importContacts(getDb(), user.id, parsed.rows);
  } catch (err) {
    console.error("[contacts] import failed:", err instanceof Error ? err.message : "unknown");
    back({ error: "The import failed part way. Check your contacts before importing again." });
  }

  revalidatePath("/dashboard");
  const first = parsed.skipped[0];
  back({
    msg: first
      ? `Imported ${imported} contacts. Skipped ${parsed.skipped.length}; row ${first.row}: ${first.error}`
      : `Imported ${imported} contacts.`,
  });
}
