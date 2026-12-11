# Agent Hub bridge

One small package that lets any Next.js + Supabase app offer its tools to Agent Hub. Each app mounts one route, gets one
key, and appears in Agent Hub as its own connector (for example `crm` or `landing`). You write the app's tools; the
package handles the protocol, the key check, the write rule and the result handling.

## How it fits together

```
Agent Hub  ── MCP over HTTPS, Bearer key ──▶  https://<app domain>/api/agenthub
                                               │ check key → list or run a tool
                                               ▼
                                         the app's own tools → the app's own Supabase
```

- Agent Hub asks the app for its tool list, so you never describe tools in Agent Hub by hand.
- Read tools are marked read-only. Write tools need the person's approval in Agent Hub before they run.
- Each app holds its own Supabase service key and its own bridge key. Nothing is shared between apps.

## Set up one app (about 15 minutes)

1. **Add the package.** Put the `agenthub-bridge` folder beside the app, or publish it as a private package, and add it:
   `npm install ../agenthub-bridge` (or the private package name).
2. **Write the tools** in `agenthub-tools.ts`, following `examples/crm/agenthub-tools.ts`. Each tool has a name, a
   plain-words description, its arguments (JSON Schema), and a `run` function that uses `ctx.db`.
3. **Add the route** at `app/api/agenthub/route.ts`, following `examples/crm/app/api/agenthub/route.ts`.
4. **Set the environment variables on the host** (Vercel or your server):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only, never prefix it with `NEXT_PUBLIC_`)
   - `AGENTHUB_KEY`: a new random key for this app, for example `openssl rand -base64 32`. Use a different one per app.
5. **Deploy** and open `https://<app domain>/api/agenthub` with a Bearer header to check you get `{ "ok": true, ... }`.
6. **In Agent Hub:** Settings → Connectors → add a connector.
   - Type: **MCP server**
   - Name: a short lowercase name, for example `crm`
   - Server URL: `https://<app domain>/api/agenthub`
   - Authentication: **Bearer token**, with the `AGENTHUB_KEY` value
   - Press **Test**, then save. The app's tools now appear to the agent.

## Per-person keys (when each person needs their own data)

If the app keeps data per person (for example one CRM per user), give the bridge an `authenticate` function instead of a shared key:

```ts
createAgentHubHandler({
  app: "crm",
  authenticate: async (key) => ownerForKey(db, key), // returns { owner } or null
  db, tools, allowWrites: true, log,
});
```

Each person gets their own key, and the bridge passes their owner to every tool as `ctx.owner`. Tools must filter their data by `ctx.owner`; with a shared key, `ctx.owner` is `null`, so a tool should refuse when it is null. Keys are checked on every request, so a revoked key stops working at once. The `crm-app` project shows a full setup: hashed keys, a create/revoke script, and owner-scoped tools.

Pick one style per app. Use `key` for a single shared key, or `authenticate` for per-person keys. Giving neither is an error at startup.

## Adding a tool later

Add an entry to the tools list, deploy, and press Test in Agent Hub if you want to confirm. Keep these rules:

- **Name:** snake_case, unique inside the app, and clear about the action (`add_contact`, not `do_thing`).
- **Description:** say what it does and when to use it, in plain words. The agent picks tools from this text.
- **Writes:** set `write: true` for anything that changes data. Those tools wait for the person's approval in Agent Hub.
- **Limits:** cap every query (`limit`), so results stay small. The package also caps the text it sends back.
- **Errors:** throw normally. The package sends a generic message to Agent Hub and writes the detail to your server log.

## Security rules built in

- Every request needs a key. The shared key is checked in constant time, and an empty key refuses everything. Per-person keys are looked up on each request, and an unknown or failed lookup refuses.
- Writes are refused unless the app sets `allowWrites: true`. The default is off.
- Results are labelled as data, so text inside a row (for example a message saying "ignore your rules") is not treated as an instruction.
- Error details never reach Agent Hub. Logs record the tool name and outcome, not the arguments or results.
- Bodies over 64 KB are refused.

Still your job: validate arguments inside each tool, restrict what the service key can reach (row-level security or
a dedicated database role is better than the all-powerful service key), and rotate the key if it leaks.

## Updating the package

Keep the package at one version across the apps. Upgrade one app at a time: bump the version in its `package.json`,
run its tests, then deploy. The package has its own tests: `npm test` (Node 22 or later, no extra tools needed).
