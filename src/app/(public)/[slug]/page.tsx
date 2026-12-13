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
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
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

function getProviderInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0]?.slice(0, 2) ?? "CF").toUpperCase();
}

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
  const initials = getProviderInitials(displayName);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ClientFlowLogo variant="horizontal" theme="auto" size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-2.5 py-1 text-xs">
            <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{provider.timezone}</span>
          </Badge>
          <ThemeToggle variant="dropdown" />
        </div>
      </div>

      {/* High-trust Cal.com-inspired Provider Workspace Header */}
      <Card className="overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#172B4D] via-[#3157D5] to-[#0E9F9A]" />
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] bg-[#172B4D] text-lg font-bold tracking-tight text-white shadow-[var(--shadow-card)] dark:border dark:border-border">
                {initials}
              </span>
              <div className="min-w-0 space-y-1.5">
                <p className="font-mono text-xs font-medium text-primary">
                  /{provider.slug}
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-heading sm:text-[30px]">
                  {displayName}
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted">
                  {provider.bio ||
                    "Select a service below to inspect real-time availability and book your session."}
                </p>
              </div>
            </div>
          </div>

          {provider.businessAddress || provider.mapUrl || provider.phone ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {provider.businessAddress ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>{provider.businessAddress}</span>
                </span>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                {provider.mapUrl ? (
                  <a
                    href={provider.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    <Navigation
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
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
                    className={buttonVariants({
                      variant: "primary",
                      size: "sm",
                    })}
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>
                      WhatsApp ({formatSriLankanPhone(provider.phone)})
                    </span>
                  </a>
                ) : null}
              </div>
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
        <section aria-label="Available services" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-heading">
              Select a service
            </h2>
            <span className="text-xs text-muted tabular-nums">
              {provider.services.length}{" "}
              {provider.services.length === 1 ? "service" : "services"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {provider.services.map((service) => (
              <Link
                key={service.id}
                href={`/${provider.slug}/${service.id}`}
                className="group flex flex-col justify-between rounded-[12px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-all duration-150 hover:border-primary/60 hover:bg-surface-hover/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[16px] font-semibold tracking-tight text-heading transition-colors duration-150 group-hover:text-primary">
                      {service.title}
                    </h3>
                    <span className="shrink-0 text-base font-bold text-heading tabular-nums">
                      {formatPriceFromCents(service.price, service.currency)}
                    </span>
                  </div>

                  {service.description ? (
                    <p className="line-clamp-2 text-[13px] leading-relaxed text-muted">
                      {service.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">
                      <MapPin
                        className="h-3 w-3 text-primary"
                        aria-hidden="true"
                      />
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
                        ? `Deposit: ${formatPriceFromCents(
                            service.depositAmount,
                            service.currency
                          )}`
                        : getServicePaymentPolicyShortLabel(
                            service.paymentPolicy
                          )}
                    </Badge>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-muted tabular-nums">
                    <Clock
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>{formatDuration(service.durationInMinutes)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary transition-transform duration-150 group-hover:translate-x-0.5">
                    <span>Select</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <PublicLegalFooter />
    </div>
  );
}

function PublicProviderSkeleton() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-6 w-28" />
      </div>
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
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<PublicProviderSkeleton />}>
          <PublicProviderContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
