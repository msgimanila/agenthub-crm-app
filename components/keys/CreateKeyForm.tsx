"use client";

import { useActionState, useState } from "react";
import { createKeyAction, type KeyState } from "@/app/keys/actions";

/** The key appears here once, after it is made. It is not put in the URL, so it stays out of history and logs. */
export function CreateKeyForm() {
  const [state, action, pending] = useActionState(createKeyAction, {} as KeyState);
  const [copied, setCopied] = useState(false);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false); // The key is selectable, so the person can still copy it by hand.
    }
  }

  return (
    <section>
      <form action={action} className="row">
        <label>
          Name for this key
          <input name="label" required maxLength={100} placeholder="For example: Agent Hub on my laptop" />
        </label>
        <button type="submit" disabled={pending}>{pending ? "Making…" : "Make key"}</button>
      </form>

      {state.error && <p role="alert" className="notice error">{state.error}</p>}

      {state.key && (
        <div role="status" className="notice key-once">
          <p><strong>Copy this key now. It will not be shown again.</strong></p>
          <code className="key">{state.key}</code>
          <div className="row">
            <button type="button" onClick={() => copy(state.key!)}>{copied ? "Copied" : "Copy key"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
