"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { updateContact, validateContact } from "@/lib/contacts";
import { parseDetails } from "@/lib/contact-details";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saves every field of a contact from the edit form, then returns to its page with a message. */
export async function updateContactAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id)) redirect("/dashboard?error=" + encodeURIComponent("That contact could not be found."));

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") raw[key] = value;
  }
  const base = validateContact(raw);
  if (!base.ok) redirect(`/contacts/${id}?error=${encodeURIComponent(base.error)}`);
  const details = parseDetails(raw);
  if (!details.ok) redirect(`/contacts/${id}?error=${encodeURIComponent(details.error)}`);

  let saved = false;
  try {
    saved = await updateContact(getDb(), user.id, id, { ...base.value, ...details.value });
  } catch (err) {
    console.error("[contacts] update failed:", err instanceof Error ? err.message : "unknown");
  }
  if (!saved) redirect(`/contacts/${id}?error=${encodeURIComponent("The contact could not be saved. Try again.")}`);

  revalidatePath("/dashboard");
  revalidatePath(`/contacts/${id}`);
  redirect(`/contacts/${id}?msg=${encodeURIComponent("Contact saved.")}`);
}
