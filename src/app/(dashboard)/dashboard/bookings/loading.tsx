import { Skeleton } from "@/components/ui/Skeleton";

export default function BookingsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>

      <Skeleton className="h-14" />
      <Skeleton className="h-10" />
      <Skeleton className="h-80" />
    </div>
  );
}
