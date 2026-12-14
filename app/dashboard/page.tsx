import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, KeyRound, LogOut, Mail, Phone, UserRound, Users } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dashboardStats } from "@/lib/dashboard";
import { signOut } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const stats = await dashboardStats(getDb(), user.id);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-400">Signed in as {user.email}</p>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 transition hover:bg-zinc-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat icon={Users} label="Contacts" value={stats.totalContacts} tone="indigo" />
        <Stat icon={CalendarPlus} label="Added this week" value={stats.addedThisWeek} tone="emerald" />
        <Stat icon={KeyRound} label="Active keys" value={stats.activeKeys} tone="amber" />
      </section>

      <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <h2 className="text-lg font-semibold">Recent contacts</h2>
        {stats.recent.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center text-zinc-400">
            <UserRound className="mb-3 h-10 w-10 text-zinc-600" aria-hidden="true" />
            <p>No contacts yet.</p>
            <p className="text-sm text-zinc-500">Add one from Agent Hub, and it will show here.</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-800">
            {stats.recent.map((c) => (
              <li key={c.id} className="flex items-center gap-4 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-medium text-zinc-300">
                  {c.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.name}</p>
                  <p className="flex flex-wrap gap-x-3 text-sm text-zinc-500">
                    {c.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {c.email}
                      </span>
                    )}
                    {c.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {c.phone}
                      </span>
                    )}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-zinc-500" dateTime={c.created_at}>
                  {new Date(c.created_at).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href="/keys"
        className="mt-6 flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 transition hover:border-indigo-500/60 hover:bg-zinc-900"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-medium">Manage keys and connect to Agent Hub</span>
            <span className="block text-sm text-zinc-500">Make, copy or revoke your keys</span>
          </span>
        </span>
        <span aria-hidden="true" className="text-zinc-500">→</span>
      </Link>
    </main>
  );
}

const tones = {
  indigo: "bg-indigo-600/20 text-indigo-400",
  emerald: "bg-emerald-600/20 text-emerald-400",
  amber: "bg-amber-600/20 text-amber-400",
} as const;

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: "true" }>;
  label: string;
  value: number;
  tone: keyof typeof tones;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
      <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-sm text-zinc-400">{label}</div>
    </div>
  );
}
