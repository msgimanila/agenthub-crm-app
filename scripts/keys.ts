// Create, list and revoke per-person keys for the CRM. Run from the project folder, with the Supabase
// values in .env.local:
//
//   node --env-file=.env.local --experimental-strip-types scripts/keys.ts create <owner> [label]
//   node --env-file=.env.local --experimental-strip-types scripts/keys.ts list <owner>
//   node --env-file=.env.local --experimental-strip-types scripts/keys.ts revoke <key-id>
//
// <owner> is a stable id for the person, for example their work email. Everyone with a key for the
// same owner sees the same contacts.

import { getDb } from "../lib/db.ts";
import { createKey, listKeys, revokeKey } from "../lib/keys.ts";

const [cmd, arg, label] = process.argv.slice(2);
const usage = () => {
  console.log("Usage:\n  keys.ts create <owner> [label]\n  keys.ts list <owner>\n  keys.ts revoke <key-id>");
  process.exit(1);
};

const db = getDb();

if (cmd === "create" && arg) {
  const made = await createKey(db, arg, label ?? "");
  console.log(`Key id: ${made.id}`);
  console.log(`Key for ${arg}: ${made.key}`);
  console.log("Give this key to the person now. It cannot be shown again; if it is lost, create a new one and revoke this one.");
} else if (cmd === "list" && arg) {
  const rows = await listKeys(db, arg);
  if (rows.length === 0) console.log(`No keys for ${arg}.`);
  for (const r of rows) {
    const state = r.revoked_at ? `revoked ${r.revoked_at}` : "active";
    console.log(`${r.id}  ${state}  ${r.label ?? ""}  (made ${r.created_at})`);
  }
} else if (cmd === "revoke" && arg) {
  const ok = await revokeKey(db, arg);
  console.log(ok ? `Revoked ${arg}. It no longer works.` : `No active key ${arg}.`);
} else {
  usage();
}
