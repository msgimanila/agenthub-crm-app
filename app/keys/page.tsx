import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listKeys } from "@/lib/keys";
import { CreateKeyForm } from "@/components/keys/CreateKeyForm";
import { revokeKeyAction } from "./actions";
import { signOut } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export default async function KeysPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const keys = await listKeys(getDb(), user.id);
  const host = (await headers()).get("host") ?? "your-domain";
  const serverUrl = `https://${host}/api/agenthub`;

  return (
    <main className="page">
      <header className="row between">
        <h1>Your Lead Bank keys</h1>
        <form action={signOut}>
          <button type="submit" className="secondary">Sign out</button>
        </form>
      </header>
      <p>Signed in as {user.email}. <Link href="/dashboard">Back to dashboard</Link></p>

      <h2>Connect to Agent Hub</h2>
      <ol>
        <li>Make a key below, and copy it.</li>
        <li>In Agent Hub, open Settings → Connectors, and add an MCP server.</li>
        <li>Server URL: <code>{serverUrl}</code></li>
        <li>Authentication: Bearer token, with the key.</li>
        <li>Press Test, then save.</li>
      </ol>

      <h2>Make a key</h2>
      <CreateKeyForm />

      <h2>Your keys</h2>
      {keys.length === 0 && <p>No keys yet.</p>}
      <ul className="list">
        {keys.map((k) => (
          <li key={k.id} className="row between">
            <span>
              {k.label ?? "Unnamed key"}
              <small> · made {new Date(k.created_at).toLocaleDateString()}</small>
              {k.revoked_at ? <small> · revoked</small> : <small> · active</small>}
            </span>
            {!k.revoked_at && (
              <form action={revokeKeyAction}>
                <input type="hidden" name="id" value={k.id} />
                <button type="submit" className="secondary">Revoke</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
