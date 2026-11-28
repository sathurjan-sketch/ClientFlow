import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ServiceForm } from "@/components/dashboard/ServiceForm";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function EditServiceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user] = await Promise.all([params, requireCurrentUser()]);

  const service = await prisma.service.findFirst({
    where: {
      id,
      userId: user.id,
    },
    select: {
      id: true,
      title: true,
      description: true,
      durationInMinutes: true,
      price: true,
      currency: true,
      locationType: true,
      locationDetails: true,
      paymentPolicy: true,
      depositAmount: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      minNoticeMinutes: true,
      maxHorizonDays: true,
      isActive: true,
    },
  });

  if (!service) {
    notFound();
  }

  return (
    <ServiceForm
      mode="edit"
      defaultCurrency={user.currency}
      initialData={service}
    />
  );
}

function EditServiceSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
      <Skeleton className="h-44" />
    </div>
  );
}

export default function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
          Edit Service
        </h1>
        <p className="mt-1 text-sm text-muted">
          Update service details, pricing, location, and scheduling rules.
        </p>
      </div>

      <Suspense fallback={<EditServiceSkeleton />}>
        <EditServiceContent params={params} />
      </Suspense>
    </div>
  );
}
