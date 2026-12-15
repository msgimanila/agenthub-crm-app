/** A grey placeholder block that pulses while the real content loads. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-zinc-800/70 ${className}`} />;
}
