import { Suspense } from "react";
import Link from "next/link";
import { Briefcase, Plus } from "lucide-react";
import { ServiceCard } from "@/components/dashboard/ServiceCard";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function ServicesList() {
  const user = await requireCurrentUser();

  const services = await prisma.service.findMany({
    where: { userId: user.id },
    include: {
      _count: {
        select: { bookings: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (services.length === 0) {
    return (
      <EmptyState
        icon={<Briefcase className="h-6 w-6" aria-hidden="true" />}
        title="No services yet"
        description="Create your first bookable service so clients can choose a duration, see transparent pricing, and book online."
        action={
          <Link
            href="/dashboard/services/new"
            className={buttonVariants({ variant: "primary" })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create First Service</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {services.map((service) => (
        <ServiceCard
          key={service.id}
          service={service}
          providerSlug={user.slug}
        />
      ))}
    </div>
  );
}

function ServicesSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
    </div>
  );
}

export default function ServicesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">
            Services
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage the appointments and offerings clients can book with you.
          </p>
        </div>
        <Link
          href="/dashboard/services/new"
          className={buttonVariants({ variant: "primary", className: "shrink-0" })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Service</span>
        </Link>
      </div>

      <Suspense fallback={<ServicesSkeleton />}>
        <ServicesList />
      </Suspense>
    </div>
  );
}
