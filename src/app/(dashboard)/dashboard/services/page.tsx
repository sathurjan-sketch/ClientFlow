import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ServicesDirectory } from "@/components/dashboard/ServicesDirectory";
import { buttonVariants } from "@/components/ui/Button";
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

  return <ServicesDirectory services={services} providerSlug={user.slug} />;
}

function ServicesSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-10" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
      </div>
    </div>
  );
}

export default function ServicesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            Services
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage offerings, session lengths, locations, and LKR or USD fees.
          </p>
        </div>
        <Link
          href="/dashboard/services/new"
          className={buttonVariants({
            variant: "primary",
            size: "sm",
            className: "w-fit shrink-0",
          })}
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
