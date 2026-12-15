"use client";

import { Ban } from "lucide-react";
import { revokeKeyAction } from "@/app/keys/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";

export function RevokeKeyButton({ id, label }: { id: string; label: string }) {
  return (
    <form
      action={revokeKeyAction}
      onSubmit={(e) => {
        if (!window.confirm(`Revoke "${label}"? Agent Hub will stop working with this key.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton pendingText="Revoking…"
        className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
      >
        <Ban className="h-4 w-4" aria-hidden="true" />
        Revoke
      </SubmitButton>
    </form>
  );
}
