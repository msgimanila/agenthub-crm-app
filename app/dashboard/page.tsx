import Link from "next/link";
import { redirect } from "next/navigation";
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
    <main className="page" style={{ fontFamily: "system-ui", padding: 24, maxWidth: 800 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Dashboard</h1>
        <form action={signOut}>
          <button type="submit" className="secondary">Sign out</button>
        </form>
      </header>
      <p>Signed in as {user.email}.</p>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <Stat label="Contacts" value={stats.totalContacts} />
        <Stat label="Added this week" value={stats.addedThisWeek} />
        <Stat label="Active keys" value={stats.activeKeys} />
      </section>

      <h2>Recent contacts</h2>
      {stats.recent.length === 0 && <p>No contacts yet. Add one from Agent Hub, and it will show here.</p>}
      <ul className="list">
        {stats.recent.map((c) => (
          <li key={c.id}>
            <strong>{c.name}</strong>
            <small>
              {[c.email, c.phone].filter(Boolean).join(" · ")}
              {" · added "}
              {new Date(c.created_at).toLocaleDateString()}
            </small>
          </li>
        ))}
      </ul>

      <p>
        <Link href="/keys">Manage your keys and connect to Agent Hub</Link>
      </p>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
      <div style={{ fontSize: 28, fontWeight: 600 }}>{value}</div>
      <div style={{ color: "#555" }}>{label}</div>
    </div>
  );
}
