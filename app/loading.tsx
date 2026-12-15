export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen items-center justify-center text-sm text-zinc-400">
      <span className="animate-pulse">Loading…</span>
    </div>
  );
}
