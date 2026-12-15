import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading contact" className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Skeleton className="mb-6 h-4 w-32" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-40 md:col-span-2" />
        <Skeleton className="h-40 md:col-span-2" />
      </div>
    </main>
  );
}
