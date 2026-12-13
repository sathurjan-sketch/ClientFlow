import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { BookingScheduler } from "@/components/public/BookingScheduler";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Skeleton } from "@/components/ui/Skeleton";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function ServiceBookingContent({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  const { slug, serviceId } = await params;

  if (!SLUG_REGEX.test(slug) || !serviceId.trim()) {
    notFound();
  }

  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      isActive: true,
      user: { slug },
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
      maxHorizonDays: true,
      user: {
        select: {
          id: true,
          name: true,
          slug: true,
          timezone: true,
          businessAddress: true,
          availabilities: {
            select: { dayOfWeek: true },
          },
        },
      },
    },
  });

  if (!service || !service.user.slug) {
    notFound();
  }

  const providerName = service.user.name || service.user.slug;
  const todayDateStr = formatDateYYYYMMDDInZone(
    new Date(),
    service.user.timezone
  );
  const enabledDaysOfWeek = Array.from(
    new Set(service.user.availabilities.map((item) => item.dayOfWeek))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${service.user.slug}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted transition-colors duration-150 hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to {providerName}</span>
        </Link>
        <div className="flex items-center gap-2.5">
          <Link href="/" className="inline-flex items-center">
            <ClientFlowLogo variant="horizontal" theme="auto" size="sm" />
          </Link>
          <ThemeToggle variant="dropdown" />
        </div>
      </div>

      <BookingScheduler
        providerId={service.user.id}
        providerName={providerName}
        providerTimezone={service.user.timezone}
        providerBusinessAddress={service.user.businessAddress}
        todayDateStr={todayDateStr}
        service={{
          id: service.id,
          title: service.title,
          description: service.description,
          durationInMinutes: service.durationInMinutes,
          price: service.price,
          currency: service.currency,
          locationType: service.locationType,
          locationDetails: service.locationDetails,
          paymentPolicy: service.paymentPolicy,
          depositAmount: service.depositAmount,
          maxHorizonDays: service.maxHorizonDays,
        }}
        enabledDaysOfWeek={enabledDaysOfWeek}
      />
    </div>
  );
}

function ServiceBookingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-7 w-28" />
      </div>
      <Skeleton className="h-14" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        <Skeleton className="h-72" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}

export default function ServiceBookingPage({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-5xl">
        <Suspense fallback={<ServiceBookingSkeleton />}>
          <ServiceBookingContent params={params} />
        </Suspense>
        <PublicLegalFooter />
      </div>
    </main>
  );
}
