# Lead Bank (Next.js + Supabase, connected to Agent Hub)

A small contacts app. People sign up and sign in here, then make a key on the **Your CRM** page. They paste that key into Agent Hub, and the agent can list, find and add only their own contacts, in plain language.

## Layout

```
app/login/                  sign in and create account (Supabase Auth)
app/keys/                   signed-in page: make, list and revoke your keys
app/api/agenthub/route.ts   the Agent Hub endpoint (MCP over HTTPS); a key decides the owner
agenthub-tools.ts           list_contacts, find_contact, add_contact (owner-scoped)
lib/auth.ts                 the signed-in person (cookies), for the pages
lib/keys.ts                 keys: create, check, revoke (only a hash is stored)
scripts/keys.ts             command line: create, list and revoke a key for an owner id
lib/db.ts                   the Supabase client (service role, server only)
supabase/schema.sql         contacts and crm_api_keys tables
tests/tools.test.ts         tests for tools, keys and owner isolation, against a fake database
```

The shared bridge is in the sibling folder `../agenthub-bridge`. This project refers to it as `file:../agenthub-bridge`.

## How a person gets access

1. They create an account at `/login` and confirm their email (if confirmation is on).
2. On `/keys` they press **Make key**, name it, and copy it. It is shown once.
3. In Agent Hub: Settings → Connectors → add an **MCP server**, with the server URL shown on the page, **Bearer token** authentication, and the key. Press **Test**, then save.

Their owner id is their Supabase user id. Their contacts and keys belong to that id alone. They can revoke a key on `/keys`, and it stops working at once.

## Setup

1. **Supabase.** Create a project, then run `supabase/schema.sql` in the SQL editor. It is safe to run again.
2. **Sign-in.** In Supabase, Authentication → Providers, keep **Email** on. Decide whether to require email confirmation (recommended). Set the site URL to your domain.
3. **Environment.** Copy `.env.example` to `.env.local` locally, and set on the host:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only)
   - `SUPABASE_ANON_KEY` (the public anon key, used for sign-in)
   - `AGENT_IMPORT_MAX_ROWS` (optional, set by the admin): the most contacts the agent may add in one request. Default 25, largest allowed 500.
4. **Install and test.**
   ```
   npm install
   npm test
   npm run build
   ```
5. **Deploy** to Vercel (or another host that runs Next.js). Open `/login`, create an account, and make a key.

## Admin: keys from the command line

Keys can also be made for an owner id without signing in, for example for a service account or to help someone who can't sign in:

```
node --env-file=.env.local --experimental-strip-types scripts/keys.ts create ana@example.com "Ana's laptop"
node --env-file=.env.local --experimental-strip-types scripts/keys.ts list ana@example.com
node --env-file=.env.local --experimental-strip-types scripts/keys.ts revoke <key-id>
```

The command-line revoke works on any key, so keep it for admins only.

## Not built yet

- **Subscription.** Anyone who signs in can make keys. Before launch, the check belongs in `authenticate` (in `app/api/agenthub/route.ts`): return no owner for a person without an active subscription.
- **Password reset** and profile pages.
- **One-click connection** from Agent Hub (OAuth). The key page is the first step; see the design notes for the later version.
- **Styling.** The pages use plain class names (`page`, `row`, `stack`, `notice`, `secondary`) and have no stylesheet yet.

## Before deploying to Vercel

The bridge is referenced as a local folder (`file:../agenthub-bridge`). Vercel builds from a git repository, so either put `agenthub-bridge` in the same repo, or publish it as a private package and change the dependency to that name.

## Notes

- The owner id is the scope of data. Use the same account for the same person, every time.
- Only the service role reads or writes these tables. Row-level security is on with no public policies. Sign-in uses the anon key only to confirm who is signed in.
- `add_contact` is the only write. Agent Hub asks the person before it runs.
- With no owner, the tools refuse and show nothing.
- Contacts saved before the owner column existed have no owner, so no one sees them. Set their `owner_id` in the table editor to give them back.
- Keys are the security boundary. Anyone with a key can read and add that person's contacts, so treat keys like passwords.
