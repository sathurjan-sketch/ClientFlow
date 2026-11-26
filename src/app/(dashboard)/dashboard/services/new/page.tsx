import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ServiceForm } from "@/components/dashboard/ServiceForm";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";

async function NewServiceContent() {
  const user = await requireCurrentUser();
  return <ServiceForm mode="create" defaultCurrency={user.currency} />;
}

function NewServiceSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
      <Skeleton className="h-44" />
    </div>
  );
}

export default function NewServicePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/services"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Services</span>
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-heading">
          New Service
        </h1>
        <p className="mt-1 text-sm text-muted">
          Define duration, pricing, session location, and visibility.
        </p>
      </div>

      <Suspense fallback={<NewServiceSkeleton />}>
        <NewServiceContent />
      </Suspense>
    </div>
  );
}
