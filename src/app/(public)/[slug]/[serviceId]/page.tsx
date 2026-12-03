import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MapPin } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { BookingScheduler } from "@/components/public/BookingScheduler";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";
import {
  getServiceLocationLabel,
  getServicePaymentPolicyShortLabel,
} from "@/lib/sri-lanka";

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
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${service.user.slug}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-heading"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to {providerName}</span>
          </Link>
          <Link href="/" className="inline-flex items-center">
            <ClientFlowLogo variant="horizontal" theme="light" size="xs" />
          </Link>
        </div>

        <Card className="mt-2 overflow-hidden">
          <div className="h-1 w-full bg-primary" />
          <CardContent className="p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {providerName}
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-heading">
                  {service.title}
                </h1>
                {service.description ? (
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {service.description}
                  </p>
                ) : null}
                {service.locationDetails ? (
                  <p className="mt-2 text-xs text-muted">
                    Location note: {service.locationDetails}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Badge variant="outline">
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{formatDuration(service.durationInMinutes)}</span>
                </Badge>
                <Badge variant="outline">
                  <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{getServiceLocationLabel(service.locationType)}</span>
                </Badge>
                <Badge variant="primary">
                  {formatPriceFromCents(service.price, service.currency)}
                </Badge>
                <Badge
                  variant={
                    service.paymentPolicy === "DEPOSIT_REQUIRED"
                      ? "warning"
                      : "outline"
                  }
                >
                  {service.paymentPolicy === "DEPOSIT_REQUIRED" &&
                  service.depositAmount > 0
                    ? `Deposit required: ${formatPriceFromCents(
                        service.depositAmount,
                        service.currency
                      )}`
                    : getServicePaymentPolicyShortLabel(service.paymentPolicy)}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <BookingScheduler
        providerId={service.user.id}
        providerName={providerName}
        providerTimezone={service.user.timezone}
        todayDateStr={todayDateStr}
        service={{
          id: service.id,
          title: service.title,
          durationInMinutes: service.durationInMinutes,
          price: service.price,
          currency: service.currency,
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
      <Skeleton className="h-36" />
      <Skeleton className="h-16" />
      <Skeleton className="h-64" />
      <Skeleton className="h-44" />
    </div>
  );
}

export default function ServiceBookingPage({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<ServiceBookingSkeleton />}>
          <ServiceBookingContent params={params} />
        </Suspense>
        <PublicLegalFooter />
      </div>
    </main>
  );
}
