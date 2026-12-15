import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  Globe,
  KeyRound,
  Landmark,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Search,
  Tag,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dashboardStats } from "@/lib/dashboard";
import { allTags, listCategories, listContactsPage, type ContactRow } from "@/lib/contacts";
import { signOut } from "@/app/login/actions";
import { addContactAction, importContactsAction } from "./actions";
import { DeleteContactButton } from "@/components/contacts/DeleteContactButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const dynamic = "force-dynamic";

type PageParams = Promise<{ q?: string; tag?: string; category?: string; page?: string; msg?: string; error?: string }>;

const inputClass =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500";
const labelTextClass = "mb-1 block text-xs font-medium text-zinc-400";
const cardClass = "rounded-2xl border border-zinc-800 bg-zinc-900/60";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500";
const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700";
const btnDisabled =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-4 py-2 text-sm font-medium text-zinc-600";

export default async function DashboardPage({ searchParams }: { searchParams: PageParams }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const { q = "", tag = "", category = "", page = "", msg, error } = await searchParams;
  const db = getDb();
  const [stats, list, tags, categories] = await Promise.all([
    dashboardStats(db, user.id),
    listContactsPage(db, user.id, { q, tag, category, page: Number(page) || 1 }),
    allTags(db, user.id),
    listCategories(db, user.id),
  ]);
  const filtered = Boolean(q || tag || category);

  // Builds a dashboard link that keeps the other filters. Changing a filter goes back to the first page.
  const linkWith = (next: { q?: string; tag?: string; category?: string; page?: string }) => {
    const state = { q, tag, category, page: "", ...next };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(state)) if (value) params.set(key, value);
    const qs = params.toString();
    return qs ? `/dashboard?${qs}` : "/dashboard";
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-indigo-400">
            <Landmark className="h-4 w-4" aria-hidden="true" />
            Lead Bank
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-400">Signed in as {user.email}</p>
        </div>
        <form action={signOut}>
          <SubmitButton className={btnSecondary}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </SubmitButton>
        </form>
      </header>

      {msg && <Notice kind="ok">{msg}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat icon={Users} label="Contacts" value={stats.totalContacts} tone="indigo" />
        <Stat icon={CalendarPlus} label="Added this week" value={stats.addedThisWeek} tone="emerald" />
        <Stat icon={KeyRound} label="Active keys" value={stats.activeKeys} tone="amber" />
      </section>

      {/* Search, category and tag filters */}
      <section className={`${cardClass} mt-8 p-5`}>
        <form action="/dashboard" method="get" className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search name, email, phone, company or city"
              aria-label="Search contacts"
              className={`${inputClass} pl-9`}
            />
          </div>
          {category && <input type="hidden" name="category" value={category} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          <SubmitButton className={btnPrimary}>Search</SubmitButton>
        </form>

        {categories.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <FolderOpen className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            {categories.map((c) => {
              const active = c.name === category;
              return (
                <Link
                  key={c.name}
                  href={linkWith({ category: active ? "" : c.name })}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    active ? "bg-amber-500 text-zinc-950" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  }`}
                >
                  {c.name} <span className="opacity-70">{c.count}</span>
                </Link>
              );
            })}
          </div>
        )}

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Tag className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            {tags.map((t) => {
              const active = t === tag;
              return (
                <Link
                  key={t}
                  href={linkWith({ tag: active ? "" : t })}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    active ? "bg-indigo-600 text-white" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  }`}
                >
                  {t}
                </Link>
              );
            })}
          </div>
        )}

        {filtered && (
          <Link href="/dashboard" className="mt-4 inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-zinc-200">
            <X className="h-4 w-4" aria-hidden="true" />
            Clear search and filters
          </Link>
        )}
      </section>

      {/* Contacts */}
      <section className={`${cardClass} mt-6 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {filtered ? "Matching contacts" : "All contacts"}
            <span className="ml-2 text-sm font-normal text-zinc-500">{list.total} in total</span>
          </h2>
          <a href="/api/contacts/export" className={btnSecondary}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        </div>

        {list.rows.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center text-zinc-400">
            <Users className="mb-3 h-10 w-10 text-zinc-600" aria-hidden="true" />
            {filtered ? (
              <p>No contacts match your search or filters.</p>
            ) : (
              <>
                <p>No contacts yet.</p>
                <p className="text-sm text-zinc-500">Add one below, or import a CSV file.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <p className="mt-4 text-xs text-zinc-500">
              Showing {list.from}–{list.to} of {list.total}
            </p>
            <ul className="mt-2 divide-y divide-zinc-800">
              {list.rows.map((c) => (
                <ContactItem key={c.id} contact={c} />
              ))}
            </ul>
          </>
        )}

        {list.pageCount > 1 && (
          <nav aria-label="Contact pages" className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800 pt-4">
            <span className="text-sm text-zinc-500">
              Page {list.page} of {list.pageCount}
            </span>
            <div className="flex gap-2">
              {list.page > 1 ? (
                <Link href={linkWith({ page: String(list.page - 1) })} className={btnSecondary} rel="prev">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Link>
              ) : (
                <span aria-disabled="true" className={btnDisabled}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </span>
              )}
              {list.page < list.pageCount ? (
                <Link href={linkWith({ page: String(list.page + 1) })} className={btnSecondary} rel="next">
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <span aria-disabled="true" className={btnDisabled}>
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </div>
          </nav>
        )}
      </section>

      {/* Add contact */}
      <details className={`${cardClass} mt-6 p-5`}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-medium">
          <UserPlus className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          Add contact
        </summary>
        <form action={addContactAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Name *" required span={2} />
          <Field name="email" label="Email" type="email" />
          <Field name="phone" label="Phone" type="tel" />
          <Field name="company" label="Company" />
          <Field name="job_title" label="Job title" />
          <Field name="category" label="Category" placeholder="customer, lead, partner" list="category-options" />
          <Field name="website" label="Website" placeholder="example.com" />
          <Field name="street" label="Street address" span={2} />
          <Field name="city" label="City" />
          <Field name="region" label="Region or state" />
          <Field name="postal_code" label="Postal code" />
          <Field name="country" label="Country" />
          <Field name="tags" label="Tags" placeholder="vip, follow-up" span={2} />
          <label className="sm:col-span-2">
            <span className={labelTextClass}>Notes</span>
            <textarea name="notes" rows={3} className={inputClass} />
          </label>
          <datalist id="category-options">
            {categories.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <div className="sm:col-span-2">
            <SubmitButton className={btnPrimary}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Save contact
            </SubmitButton>
          </div>
        </form>
      </details>

      {/* Import */}
      <details className={`${cardClass} mt-4 p-5`}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-medium">
          <Upload className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          Import from CSV
        </summary>
        <form action={importContactsAction} encType="multipart/form-data" className="mt-5 space-y-4">
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="block w-full text-sm text-zinc-300 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-4 file:py-2 file:text-zinc-200 hover:file:bg-zinc-700"
          />
          <p className="text-sm text-zinc-400">
            The first row must be headers. Only <span className="text-zinc-200">name</span> is required. Other columns:
            email, phone, company, job_title, website, street, city, region, postal_code, country, category (or group),
            notes, tags. Separate several tags with a semicolon, for example <span className="text-zinc-200">vip; client</span>.
            Up to 2,000 contacts per file. Exported files import directly.
          </p>
          <SubmitButton className={btnPrimary}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import
          </SubmitButton>
        </form>
      </details>

      <Link
        href="/keys"
        className={`${cardClass} mt-6 flex items-center justify-between p-5 transition hover:border-indigo-500/60 hover:bg-zinc-900`}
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

function ContactItem({ contact: c }: { contact: ContactRow }) {
  const address = [c.street, c.city, c.region, c.postal_code, c.country].filter(Boolean).join(", ");
  const work = [c.job_title, c.company].filter(Boolean).join(" at ");
  return (
    <li className="group flex items-start gap-3 py-4">
      <Link href={`/contacts/${c.id}`} className="flex min-w-0 flex-1 items-start gap-4 rounded-lg p-1 transition hover:bg-zinc-800/40">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-medium text-zinc-300">
          {c.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium group-hover:text-indigo-300">{c.name}</p>
          {work && (
            <p className="flex items-center gap-1 text-sm text-zinc-400">
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {work}
            </p>
          )}
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500">
            {c.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden="true" />{c.email}</span>}
            {c.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{c.phone}</span>}
            {address && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{address}</span>}
          </div>
          {(c.category || c.tags.length > 0 || c.lead_score !== null) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.lead_score !== null && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Score {c.lead_score}</span>}
              {c.category && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">{c.category}</span>}
              {c.tags.map((t) => (
                <span key={t} className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-300">{t}</span>
              ))}
            </div>
          )}
        </div>
      </Link>
      <DeleteContactButton id={c.id} name={c.name} />
    </li>
  );
}

function Field({
  name,
  label,
  type = "text",
  required = false,
  placeholder,
  span = 1,
  list,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  span?: 1 | 2;
  list?: string;
}) {
  return (
    <label className={span === 2 ? "sm:col-span-2" : undefined}>
      <span className={labelTextClass}>{label}</span>
      <input name={name} type={type} required={required} placeholder={placeholder} list={list} className={inputClass} />
    </label>
  );
}

function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  const isError = kind === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`mt-6 flex items-start gap-3 rounded-lg border p-3 text-sm ${
        isError ? "border-red-500/40 bg-red-500/10 text-red-300" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
      }`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isError ? "text-red-400" : "text-emerald-400"}`} aria-hidden="true" />
      <span>{children}</span>
    </div>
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
    <div className={`${cardClass} p-5`}>
      <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-sm text-zinc-400">{label}</div>
    </div>
  );
}
