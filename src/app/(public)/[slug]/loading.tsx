import { Skeleton } from "@/components/ui/Skeleton";

export default function PublicProviderLoading() {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-4xl space-y-8">
        <Skeleton className="h-44" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    </main>
  );
}
