import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { CheckCircle2, KeyRound, Landmark, LayoutDashboard, LogOut, Plug } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listKeys } from "@/lib/keys";
import { CreateKeyForm } from "@/components/keys/CreateKeyForm";
import { CopyButton } from "@/components/keys/CopyButton";
import { RevokeKeyButton } from "@/components/keys/RevokeKeyButton";
import { signOut } from "@/app/login/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const dynamic = "force-dynamic";

const cardClass = "rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6";
const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700";

const steps = [
  "Make a key below, and copy it. The key is shown only once.",
  "In Agent Hub, open Settings → Connectors, and add an MCP server.",
  "Enter the server URL shown below.",
  "Choose Bearer token as the authentication, and paste your key.",
  "Press Test, then save.",
];

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default async function KeysPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const keys = await listKeys(getDb(), user.id);
  const host = (await headers()).get("host") ?? "your-domain";
  const serverUrl = `https://${host}/api/agenthub`;
  const activeCount = keys.filter((k) => !k.revoked_at).length;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-indigo-400">
            <Landmark className="h-4 w-4" aria-hidden="true" />
            Lead Bank
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Access keys</h1>
          <p className="mt-1 text-sm text-zinc-400">Signed in as {user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard" className={btnSecondary}>
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
          <form action={signOut}>
            <SubmitButton className={btnSecondary}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </SubmitButton>
          </form>
        </div>
      </header>

      {/* Connection steps */}
      <section className={`${cardClass} mt-8`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Plug className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          Connect to Agent Hub
        </h2>
        <ol className="mt-5 space-y-4">
          {steps.map((text, i) => (
            <li key={text} className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600/20 text-sm font-semibold text-indigo-300">
                {i + 1}
              </span>
              <p className="pt-0.5 text-sm leading-relaxed text-zinc-300">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <p className="mb-2 text-xs font-medium text-zinc-400">Server URL</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="block flex-1 break-all font-mono text-sm text-zinc-100">{serverUrl}</code>
            <CopyButton text={serverUrl} label="Copy URL" />
          </div>
        </div>
      </section>

      {/* Make a key */}
      <section className={`${cardClass} mt-6`}>
        <h2 className="text-lg font-semibold">Make a key</h2>
        <p className="mt-1 text-sm text-zinc-400">Give each device or app its own key, so you can revoke one without affecting the others.</p>
        <div className="mt-5">
          <CreateKeyForm />
        </div>
      </section>

      {/* Existing keys */}
      <section className={`${cardClass} mt-6`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Your keys</h2>
          <span className="text-sm text-zinc-500">{activeCount} active</span>
        </div>

        {keys.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center text-zinc-400">
            <KeyRound className="mb-3 h-10 w-10 text-zinc-600" aria-hidden="true" />
            <p>No keys yet.</p>
            <p className="text-sm text-zinc-500">Make your first key above.</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-800">
            {keys.map((k) => {
              const revoked = Boolean(k.revoked_at);
              return (
                <li key={k.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        revoked ? "bg-zinc-800 text-zinc-500" : "bg-indigo-600/20 text-indigo-400"
                      }`}
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className={`truncate font-medium ${revoked ? "text-zinc-500 line-through" : ""}`}>
                        {k.label ?? "Unnamed key"}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Made {formatDate(k.created_at)}
                        {revoked && k.revoked_at ? ` · Revoked ${formatDate(k.revoked_at)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:shrink-0">
                    {revoked ? (
                      <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400">Revoked</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Active
                      </span>
                    )}
                    {!revoked && <RevokeKeyButton id={k.id} label={k.label ?? "this key"} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
