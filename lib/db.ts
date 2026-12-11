import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** The app's own Supabase client, with the service-role key. Server only. Created on first use, so builds don't need the keys. */
let client: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
