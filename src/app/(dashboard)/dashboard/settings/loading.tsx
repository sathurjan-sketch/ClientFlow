import { Skeleton } from "@/components/ui/Skeleton";

export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-80" />
      </div>

      <Skeleton className="h-72" />
      <Skeleton className="h-56" />
      <Skeleton className="h-60" />
    </div>
  );
}
