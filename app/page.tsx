import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, Landmark, LogIn, Search, ShieldCheck, Tags, Upload, UserPlus } from "lucide-react";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const features = [
  {
    icon: Upload,
    title: "Collect leads",
    text: "Add leads one at a time, or import a CSV file in a single step.",
  },
  {
    icon: Tags,
    title: "Organize with categories and tags",
    text: "Group leads into categories and label them with tags, so every lead is easy to find and follow up.",
  },
  {
    icon: Search,
    title: "Search and filter",
    text: "Find any lead by name, email, company or city, and filter by category or tag.",
  },
  {
    icon: Bot,
    title: "Manage with an AI agent",
    text: "Connect Lead Bank to Agent Hub. Your agent can search, add, group and tag leads for you, and it asks for your approval before it makes a change.",
  },
  {
    icon: ShieldCheck,
    title: "Private by default",
    text: "Each person sees only their own leads. Access keys can be revoked at any time.",
  },
];

const steps = [
  { title: "Create an account", text: "Sign up with your email address and a password." },
  { title: "Add your leads", text: "Enter them by hand or import a CSV file." },
  { title: "Connect your agent", text: "Create an access key and add it to Agent Hub." },
];

export default async function HomePage() {
  // Signed-in people go straight to their dashboard.
  const user = await currentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="bg-gradient-to-b from-zinc-950 via-zinc-950 to-zinc-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <div className="flex items-center gap-2 font-semibold">
          <Landmark className="h-6 w-6 text-indigo-400" aria-hidden="true" />
          Lead Bank
        </div>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </Link>
      </header>

      <main>
        <section className="mx-auto max-w-4xl px-4 pb-16 pt-12 text-center sm:px-6 sm:pt-20">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            Powered by AI agents
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Your leads, organized and ready to act on
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-zinc-400">
            Lead Bank is an AI agent-powered lead repository for businesses and individuals. Collect your leads,
            organize them, and manage them through an AI agent, in plain language.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white transition hover:bg-indigo-500"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create account
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-6 py-3 font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign in
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-labelledby="features-heading">
          <h2 id="features-heading" className="text-center text-2xl font-semibold tracking-tight">
            Everything you need to manage your leads
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6" aria-labelledby="steps-heading">
          <h2 id="steps-heading" className="text-center text-2xl font-semibold tracking-tight">
            Get started in three steps
          </h2>
          <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
                <span className="text-sm font-semibold text-indigo-400">Step {i + 1}</span>
                <h3 className="mt-2 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center">
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white transition hover:bg-indigo-500"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create your account
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-zinc-500 sm:flex-row sm:px-6">
          <p>Lead Bank is a product of IntellicaAI.</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
            <Link href="/login?mode=signup" className="hover:text-zinc-300">Create account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
