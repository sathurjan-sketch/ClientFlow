import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CalendarX,
  Clock,
  Globe,
  MapPin,
  MessageCircle,
  Navigation,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  buildWhatsAppUrl,
  formatSriLankanPhone,
  getServiceLocationLabel,
  getServicePaymentPolicyShortLabel,
} from "@/lib/sri-lanka";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function PublicProviderContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!SLUG_REGEX.test(slug)) {
    notFound();
  }

  const provider = await prisma.user.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      phone: true,
      bio: true,
      businessAddress: true,
      mapUrl: true,
      services: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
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
        },
      },
    },
  });

  if (!provider || !provider.slug) {
    notFound();
  }

  const displayName = provider.name || provider.slug;

  return (
    <div className="space-y-8">
      <Card className="overflow-hidden">
        <div className="h-1.5 w-full bg-primary" />
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-primary text-[10px] font-bold text-primary-foreground">
                  CF
                </span>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  ClientFlow Booking
                </p>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                {displayName}
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                {provider.bio ||
                  "Choose a service below to view open times and reserve your appointment."}
              </p>
            </div>

            <Badge variant="outline" className="w-fit shrink-0 px-3 py-1.5">
              <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{provider.timezone}</span>
            </Badge>
          </div>

          {provider.businessAddress || provider.mapUrl || provider.phone ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {provider.businessAddress ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                  <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{provider.businessAddress}</span>
                </span>
              ) : null}

              {provider.mapUrl ? (
                <a
                  href={provider.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Navigation className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Directions</span>
                </a>
              ) : null}

              {provider.phone ? (
                <a
                  href={buildWhatsAppUrl(
                    provider.phone,
                    `Hi ${displayName}, I have a question about booking an appointment.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Contact on WhatsApp ({formatSriLankanPhone(provider.phone)})
                  </span>
                </a>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {provider.services.length === 0 ? (
        <EmptyState
          icon={<CalendarX className="h-6 w-6" aria-hidden="true" />}
          title="No services available right now"
          description={`${displayName} hasn't published any active services yet. Please check back later.`}
        />
      ) : (
        <section
          aria-label="Available services"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {provider.services.map((service) => (
            <Link
              key={service.id}
              href={`/${provider.slug}/${service.id}`}
              className="group flex flex-col justify-between rounded-[14px] border border-border bg-surface p-6 shadow-xs transition-all duration-150 hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-heading transition-colors group-hover:text-primary">
                    {service.title}
                  </h2>
                  <Badge variant="teal" className="shrink-0">
                    {formatPriceFromCents(service.price, service.currency)}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    <MapPin className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>{getServiceLocationLabel(service.locationType)}</span>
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
                      : getServicePaymentPolicyShortLabel(
                          service.paymentPolicy
                        )}
                  </Badge>
                </div>

                {service.description ? (
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted">
                    {service.description}
                  </p>
                ) : null}
              </div>

              <div className="mt-6 flex min-h-[44px] items-center justify-between border-t border-border pt-3 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{formatDuration(service.durationInMinutes)}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-primary transition-transform duration-150 group-hover:translate-x-0.5">
                  <span>Book now</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </section>
      )}

      <footer className="pt-2 text-center text-xs text-muted">
        Powered by{" "}
        <Link href="/" className="font-semibold text-primary hover:underline">
          ClientFlow
        </Link>
      </footer>
    </div>
  );
}

function PublicProviderSkeleton() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-44" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  );
}

export default function PublicProviderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<PublicProviderSkeleton />}>
          <PublicProviderContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
