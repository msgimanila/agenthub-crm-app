import { listKeys, type KeyDb } from "@/lib/keys";

// Figures for the signed-in dashboard. Every query filters on the owner, so a person only sees their own numbers.

export type RecentContact = { id: string; name: string; email: string | null; phone: string | null; created_at: string };

export type DashboardStats = {
  totalContacts: number;
  addedThisWeek: number;
  activeKeys: number;
  recent: RecentContact[];
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function dashboardStats(db: KeyDb, owner: string, now = new Date()): Promise<DashboardStats> {
  const who = owner.trim();
  const weekAgo = new Date(now.getTime() - WEEK_MS).toISOString();

  const total = await db.from("contacts").select("id", { count: "exact", head: true }).eq("owner_id", who);
  if (total.error) throw total.error;

  const week = await db
    .from("contacts")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", who)
    .gte("created_at", weekAgo);
  if (week.error) throw week.error;

  const recent = await db
    .from("contacts")
    .select("id,name,email,phone,created_at")
    .eq("owner_id", who)
    .order("created_at", { ascending: false })
    .limit(5);
  if (recent.error) throw recent.error;

  const keys = await listKeys(db, who);

  return {
    totalContacts: total.count ?? 0,
    addedThisWeek: week.count ?? 0,
    activeKeys: keys.filter((k) => !k.revoked_at).length,
    recent: (recent.data ?? []) as RecentContact[],
  };
}
