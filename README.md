# CRM (Next.js + Supabase, connected to Agent Hub)

## Purpose

The CRM is a small, separate Next.js app for managing contacts. Each person signs up, keeps their own contacts, and makes a key on the **Your CRM** page.

The key connects the CRM to **Agent Hub** as a **connector** (an MCP server). Once it is connected, the Agent Hub agent can list, find and add that person's contacts in plain language, for example "find Ana's email" or "add Jo Cruz, jo@example.com". The agent sees only that person's contacts.

The CRM and Agent Hub are two apps. They share no database and no code. The only link between them is the key.

## Is this a connector?

Yes. In Agent Hub the CRM is added under **Settings → Connectors** as an **MCP server**. The CRM's `/api/agenthub` endpoint speaks MCP over HTTPS, and the key is sent as a **Bearer token**.

## How it fits together

```
Person's browser
   │  sign in, make and revoke keys (/login, /keys)
   ▼
CRM (Next.js on Vercel)  ── Supabase: contacts, crm_api_keys
   ▲
   │  MCP over HTTPS: POST /api/agenthub
   │  Authorization: Bearer <key>
   │
Agent Hub (connector: CRM)
   │  the agent calls list_contacts, find_contact, add_contact
```

- The key is shown once on `/keys`. Only a hash is stored.
- A valid key decides the owner. Every tool call is limited to that owner's contacts.
- `add_contact` is the only write. Agent Hub asks the person before it runs.
- Revoking a key on `/keys` stops it working at once.

## Connecting to Agent Hub

1. Create an account at `/login` and confirm the email if confirmation is on.
2. Open `/keys` and press **Make key**. Give it a name and copy it. It is shown once.
3. In Agent Hub, open **Settings → Connectors** and add an **MCP server**:
   - **Server URL:** the URL shown on the `/keys` page (ends in `/api/agenthub`)
   - **Authentication:** Bearer token
   - **Token:** the key you copied
4. Press **Test**. If it passes, save.
5. Ask Agent Hub something like "list my contacts".

## Access and ownership

Their owner id is their Supabase user id. Their contacts and keys belong to that id alone. Use the same account for the same person every time.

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

## Setup

1. **Supabase.** Create a project, then run `supabase/schema.sql` in the SQL editor. It is safe to run again.
2. **Sign-in.** In Supabase, Authentication → Providers, keep **Email** on. Decide whether to require email confirmation (recommended). Set the site URL to your domain.
3. **Environment.** Copy `.env.example` to `.env.local` locally, and set on the host:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC_`)
   - `SUPABASE_ANON_KEY` (the public anon key, used for sign-in)
4. **Install and test.**
   ```
   npm install
   npm test
   npm run build
   ```
5. **Deploy** to Vercel (or another host that runs Next.js). Open `/login`, create an account, and make a key. Then connect it in Agent Hub as above.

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
- **One-click connection** from Agent Hub (OAuth). The key page is the first step.
- **Styling.** The pages use plain class names (`page`, `row`, `stack`, `notice`, `secondary`) and have no stylesheet yet.

## Before deploying to Vercel

The bridge is referenced as a local folder (`file:../agenthub-bridge`). Vercel builds from a git repository, so either put `agenthub-bridge` in the same repo, or publish it as a private package and change the dependency to that name.

## Notes

- The owner id is the scope of data. Use the same account for the same person, every time.
- Only the service role reads or writes these tables. Row-level security is on with no public policies. Sign-in uses the anon key only to confirm who is signed in.
- Contacts saved before the owner column existed have no owner, so no one sees them. Set their `owner_id` in the table editor to give them back.
- Keys are the security boundary. Anyone with a key can read and add that person's contacts, so treat keys like passwords. Never paste a key into chat or into the code.
