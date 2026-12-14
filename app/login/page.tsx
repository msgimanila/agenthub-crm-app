import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, LogIn, Lock, Mail, UserPlus } from "lucide-react";
import { authenticate } from "./actions";

export const dynamic = "force-dynamic";

type Search = Promise<{ error?: string; info?: string; email?: string; mode?: string }>;

const input =
  "w-full rounded-lg border bg-zinc-900 py-2.5 pl-10 pr-3 text-zinc-100 placeholder-zinc-500 outline-none transition focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500 border-zinc-700";

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const { error, info, email, mode } = await searchParams;
  const signingUp = mode === "signup";
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-zinc-950 to-zinc-900 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600/20 ring-1 ring-indigo-500/40">
            <KeyRound className="h-6 w-6 text-indigo-400" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {signingUp ? "Create your Lead Bank account" : "Sign in to Lead Bank"}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {signingUp
              ? "Create an account to start collecting and managing your leads."
              : "Sign in to view and manage your leads."}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-xl shadow-black/30 backdrop-blur">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div role="status" className="mb-5 flex items-start gap-3 rounded-lg border border-indigo-500/40 bg-indigo-500/10 p-3 text-sm text-indigo-200">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" aria-hidden="true" />
              <span>{info}</span>
            </div>
          )}

          <form action={authenticate} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-zinc-300">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  defaultValue={email ?? ""}
                  aria-invalid={error ? true : undefined}
                  placeholder="you@example.com"
                  className={input}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-zinc-300">
                Password <span className="font-normal text-zinc-500">(at least 8 characters)</span>
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={signingUp ? "new-password" : "current-password"}
                  minLength={8}
                  required
                  aria-invalid={error ? true : undefined}
                  placeholder="••••••••"
                  className={input}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                name="intent"
                value="signin"
                type="submit"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in
              </button>
              <button
                name="intent"
                value="signup"
                type="submit"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2.5 font-medium text-zinc-200 transition hover:bg-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Create account
              </button>
            </div>
          </form>
        </div>

        <Link href="/" className="mt-6 flex items-center justify-center gap-2 text-sm text-zinc-500 hover:text-zinc-300">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </main>
  );
}
