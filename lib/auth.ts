import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Sign-in for the CRM's own pages. Uses Supabase Auth with cookies. The anon key is public by design,
// so it may be read on the server; the service-role key is never used for sign-in.

/** A Supabase client bound to this request's cookies, so it knows who is signed in. */
export async function supabaseSession() {
  const store = await cookies();
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be set.");
  return createServerClient(url, anon, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list: { name: string; value: string; options?: Parameters<typeof store.set>[2] }[]) => {
        // Cookies can't be set while a server component renders. The next request refreshes them.
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {}
      },
    },
  });
}

/** The signed-in person, or null. Their id is the owner id for their contacts and keys. */
export async function currentUser(): Promise<{ id: string; email: string } | null> {
  const { data, error } = await (await supabaseSession()).auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}
