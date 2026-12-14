"use server";

import { redirect } from "next/navigation";
import { supabaseSession } from "@/lib/auth";

const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sends the person back to /login with a message. The email is kept, so they don't have to retype it. */
function back(message: string, kind: "error" | "info", email = ""): never {
  const params = new URLSearchParams({ [kind]: message });
  if (email) params.set("email", email);
  redirect(`/login?${params.toString()}`);
}

/** Sign in or create an account, depending on which button was pressed. */
export async function authenticate(formData: FormData) {
  const intent = String(formData.get("intent") ?? "signin");
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  const password = String(formData.get("password") ?? "");
  if (!EMAIL_RE.test(email)) back("Enter a valid email address.", "error", email);
  if (password.length < MIN_PASSWORD) back(`The password needs at least ${MIN_PASSWORD} characters.`, "error", email);

  const supabase = await supabaseSession();
  if (intent === "signup") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) back("The account could not be created. Check the details, or sign in if you already have one.", "error", email);
    // With email confirmation on, there is no session until the address is confirmed.
    if (!data.session) back("Check your email and confirm your address, then sign in.", "info", email);
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) back("Wrong email or password. Check both and try again.", "error", email);
  }
  redirect("/dashboard");
}

export async function signOut() {
  await (await supabaseSession()).auth.signOut();
  redirect("/login");
}
