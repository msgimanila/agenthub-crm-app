import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading" className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-4">
        <Skeleton className="mx-auto h-12 w-12 rounded-xl" />
        <Skeleton className="mx-auto h-7 w-48" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </main>
  );
}
