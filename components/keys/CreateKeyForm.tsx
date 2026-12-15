"use client";

import { useActionState } from "react";
import { AlertCircle, KeyRound } from "lucide-react";
import { createKeyAction, type KeyState } from "@/app/keys/actions";
import { CopyButton } from "./CopyButton";

/** The key appears here once, after it is made. It is not put in the URL, so it stays out of history and logs. */
export function CreateKeyForm() {
  const [state, action, pending] = useActionState(createKeyAction, {} as KeyState);

  return (
    <div>
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="mb-1 block text-xs font-medium text-zinc-400">Name for this key</span>
          <input
            name="label"
            required
            maxLength={100}
            placeholder="For example: Agent Hub on my laptop"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          {pending ? "Making…" : "Make key"}
        </button>
      </form>

      {state.error && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          {state.error}
        </p>
      )}

      {state.key && (
        <div role="status" className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="font-medium text-amber-200">Copy this key now. It will not be shown again.</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="block flex-1 break-all rounded-lg bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100">
              {state.key}
            </code>
            <CopyButton text={state.key} label="Copy key" />
          </div>
        </div>
      )}
    </div>
  );
}
