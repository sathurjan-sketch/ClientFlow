import { Skeleton } from "@/components/ui/Skeleton";

export default function EditServiceLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
      <Skeleton className="h-44" />
    </div>
  );
}
