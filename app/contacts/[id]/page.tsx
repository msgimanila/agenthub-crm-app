import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShoppingBag,
  Tag,
  Target,
} from "lucide-react";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getContact } from "@/lib/contacts";
import { SOCIAL_KEYS, type SocialKey } from "@/lib/contact-details";
import { DeleteContactButton } from "@/components/contacts/DeleteContactButton";
import { EditContactForm } from "./EditContactForm";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cardClass = "rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5";
const SOCIAL_LABELS: Record<SocialKey, string> = {
  linkedin: "LinkedIn",
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
  tiktok: "TikTok",
};

type PageParams = Promise<{ msg?: string; error?: string }>;

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: PageParams;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const { msg, error } = await searchParams;
  if (!UUID_RE.test(id)) notFound();
  const c = await getContact(getDb(), user.id, id);
  if (!c) notFound();

  const address = [c.street, c.city, c.region, c.postal_code, c.country].filter(Boolean);
  const socialEntries = SOCIAL_KEYS.filter((key) => c.social[key]);
  const total = c.purchases.reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const hasPurchaseAmounts = c.purchases.some((p) => p.amount !== null);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to contacts
      </Link>

      {msg && <Notice kind="ok">{msg}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-600/20 text-2xl font-semibold text-indigo-300">
            {c.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
            {(c.job_title || c.company) && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-400">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {[c.job_title, c.company].filter(Boolean).join(" at ")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {c.lead_score !== null && <ScorePill score={c.lead_score} />}
              {c.category && <Pill tone="amber">{c.category}</Pill>}
              {c.source && <Pill tone="zinc">Source: {c.source}</Pill>}
            </div>
          </div>
        </div>
        <DeleteContactButton id={c.id} name={c.name} />
      </header>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {/* Profile */}
        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Profile</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <DetailRow label="First name" value={c.first_name} />
            <DetailRow label="Full name" value={c.name} />
            <DetailRow label="Lead score" value={c.lead_score !== null ? `${c.lead_score} / 100` : null} />
            <DetailRow label="Source" value={c.source} />
            <DetailRow label="Date of entry" value={formatDateTime(c.created_at)} />
            <DetailRow label="Last updated" value={formatDateTime(c.updated_at ?? c.created_at)} />
          </dl>
        </section>

        {/* Contact */}
        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Contact</h2>
          <ul className="space-y-3 text-sm">
            <ContactLine icon={Mail} label="Email" value={c.email} href={c.email ? `mailto:${c.email}` : null} />
            <ContactLine icon={Phone} label="Phone" value={c.phone} href={c.phone ? `tel:${c.phone.replace(/[^+\d]/g, "")}` : null} />
            <ContactLine icon={MessageCircle} label="WhatsApp" value={c.whatsapp} href={whatsappLink(c.whatsapp)} />
            <ContactLine icon={Send} label="Telegram" value={c.telegram} href={telegramLink(c.telegram)} />
            <ContactLine icon={Globe} label="Website" value={c.website?.replace(/^https?:\/\//, "") ?? null} href={c.website} />
          </ul>
        </section>

        {/* Address */}
        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Address</h2>
          {address.length === 0 ? (
            <p className="text-sm text-zinc-500">No address added.</p>
          ) : (
            <p className="flex items-start gap-2 text-sm leading-relaxed text-zinc-200">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
              {address.join(", ")}
            </p>
          )}
        </section>

        {/* Social media */}
        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Social media</h2>
          {socialEntries.length === 0 ? (
            <p className="text-sm text-zinc-500">No social media accounts added.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {socialEntries.map((key) => {
                const value = c.social[key] as string;
                const isUrl = /^https?:\/\//i.test(value);
                return (
                  <li key={key} className="flex justify-between gap-4">
                    <span className="text-zinc-500">{SOCIAL_LABELS[key]}</span>
                    {isUrl ? (
                      <a href={value} target="_blank" rel="noopener noreferrer" className="truncate text-indigo-300 hover:underline">
                        {value.replace(/^https?:\/\//i, "")}
                      </a>
                    ) : (
                      <span className="truncate text-zinc-200">{value}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Short details and notes */}
        <section className={`${cardClass} md:col-span-2`}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Details</h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-zinc-500">Short details</dt>
              <dd className="mt-1 whitespace-pre-line text-zinc-200">{c.summary ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Notes</dt>
              <dd className="mt-1 whitespace-pre-line text-zinc-200">{c.notes ?? "—"}</dd>
            </div>
          </dl>
        </section>

        {/* Purchases */}
        <section className={`${cardClass} md:col-span-2`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Purchases
            </h2>
            {hasPurchaseAmounts && <span className="text-sm text-zinc-400">Total {total.toLocaleString()}</span>}
          </div>
          {c.purchases.length === 0 ? (
            <p className="text-sm text-zinc-500">No purchases recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-zinc-500">
                  <tr>
                    <th className="py-2 font-medium">Date</th>
                    <th className="py-2 font-medium">Item</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {c.purchases.map((p, i) => (
                    <tr key={i}>
                      <td className="py-2 text-zinc-400">{p.date ?? "—"}</td>
                      <td className="py-2 text-zinc-200">{p.item}</td>
                      <td className="py-2 text-right tabular-nums text-zinc-200">{p.amount !== null ? p.amount.toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Tags */}
        <section className={`${cardClass} md:col-span-2`}>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
            <Tag className="h-4 w-4" aria-hidden="true" />
            Tags
          </h2>
          {c.tags.length === 0 ? (
            <p className="text-sm text-zinc-500">No tags.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {c.tags.map((t) => (
                <Pill key={t} tone="indigo">{t}</Pill>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit */}
      <details className={`${cardClass} mt-6`}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-medium">
          <Target className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          Edit details
        </summary>
        <div className="mt-6">
          <EditContactForm contact={c} />
        </div>
      </details>
    </main>
  );
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function whatsappLink(value: string | null) {
  const digits = value?.replace(/[^\d]/g, "") ?? "";
  return digits ? `https://wa.me/${digits}` : null;
}

function telegramLink(value: string | null) {
  const handle = value?.replace(/^@/, "") ?? "";
  return /^[A-Za-z0-9_]{5,}$/.test(handle) ? `https://t.me/${handle}` : null;
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="mt-0.5 text-zinc-200">{value || "—"}</dd>
    </div>
  );
}

function ContactLine({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: "true" }>;
  label: string;
  value: string | null;
  href: string | null;
}) {
  return (
    <li className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-zinc-500">{label}</p>
        {value ? (
          href ? (
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="break-all text-indigo-300 hover:underline">
              {value}
            </a>
          ) : (
            <p className="break-all text-zinc-200">{value}</p>
          )
        ) : (
          <p className="text-zinc-600">—</p>
        )}
      </div>
    </li>
  );
}

const pillTones = {
  indigo: "bg-indigo-500/15 text-indigo-300",
  amber: "bg-amber-500/15 text-amber-300",
  zinc: "bg-zinc-800 text-zinc-300",
} as const;

function Pill({ tone, children }: { tone: keyof typeof pillTones; children: React.ReactNode }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${pillTones[tone]}`}>{children}</span>;
}

function ScorePill({ score }: { score: number }) {
  const tone = score >= 70 ? "bg-emerald-500/15 text-emerald-300" : score >= 40 ? "bg-amber-500/15 text-amber-300" : "bg-zinc-800 text-zinc-300";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>Lead score {score}</span>;
}

function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  const isError = kind === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`mb-6 flex items-start gap-3 rounded-lg border p-3 text-sm ${
        isError ? "border-red-500/40 bg-red-500/10 text-red-300" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
      }`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isError ? "text-red-400" : "text-emerald-400"}`} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
