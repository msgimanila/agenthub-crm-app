import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading your contacts" className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Skeleton className="mb-2 h-4 w-24" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-6 h-16 w-full" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="mt-8 h-32 w-full" />
      <div className="mt-6 space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <Skeleton className="h-6 w-48" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-2">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
