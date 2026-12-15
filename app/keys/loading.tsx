import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading your keys" className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Skeleton className="mb-2 h-4 w-24" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-8 h-64 w-full" />
      <Skeleton className="mt-6 h-40 w-full" />
      <Skeleton className="mt-6 h-56 w-full" />
    </main>
  );
}
