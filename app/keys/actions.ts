"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createKey, revokeKey } from "@/lib/keys";

export type KeyState = { key?: string; label?: string; error?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Makes a key for the signed-in person. The key is returned once, to the form, and never stored in plain text. */
export async function createKeyAction(_prev: KeyState, formData: FormData): Promise<KeyState> {
  const user = await currentUser();
  if (!user) return { error: "Sign in again to make a key." };
  const label = String(formData.get("label") ?? "").trim().slice(0, 100);
  if (!label) return { error: "Give the key a name, for example the device it is for." };
  try {
    const made = await createKey(getDb(), user.id, label);
    revalidatePath("/keys");
    return { key: made.key, label };
  } catch (err) {
    console.error("[keys] create failed:", err instanceof Error ? err.message : "unknown");
    return { error: "The key could not be made. Try again." };
  }
}

/** Revokes one of the signed-in person's keys. Other people's keys cannot be revoked from here. */
export async function revokeKeyAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/login");
  const id = String(formData.get("id") ?? "");
  if (UUID_RE.test(id)) {
    try {
      await revokeKey(getDb(), id, user.id);
    } catch (err) {
      console.error("[keys] revoke failed:", err instanceof Error ? err.message : "unknown");
    }
  }
  revalidatePath("/keys");
}
