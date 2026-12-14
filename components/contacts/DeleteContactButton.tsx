"use client";

import { Trash2 } from "lucide-react";
import { deleteContactAction } from "@/app/dashboard/actions";

export function DeleteContactButton({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={deleteContactAction}
      onSubmit={(e) => {
        if (!window.confirm(`Delete ${name}? This cannot be undone.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-label={`Delete ${name}`}
        className="rounded-lg p-2 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
