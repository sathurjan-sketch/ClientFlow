import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import { PrintReceiptButton } from "@/components/public/PrintReceiptButton";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatUtcTimeInZone } from "@/lib/slots";

function formatDateInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeZone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeZone: "UTC",
    }).format(date);
  }
}

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  CANCELLED: "danger",
};

async function ConfirmationContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      clientName: true,
      clientEmail: true,
      clientNotes: true,
      startTime: true,
      endTime: true,
      status: true,
      service: {
        select: {
          title: true,
          durationInMinutes: true,
          price: true,
        },
      },
      user: {
        select: {
          name: true,
          slug: true,
          timezone: true,
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const providerName = booking.user.name || booking.user.slug || "Provider";
  const providerTimezone = booking.user.timezone;
  const formattedDate = formatDateInZone(booking.startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(booking.startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(booking.endTime, providerTimezone);
  const statusVariant = STATUS_BADGE_VARIANT[booking.status] ?? "success";

  const StatusIcon =
    booking.status === "CANCELLED"
      ? XCircle
      : booking.status === "PENDING"
        ? Clock
        : CheckCircle2;

  return (
    <Card className="overflow-hidden print:border-zinc-300 print:shadow-none">
      <div className="h-1.5 w-full bg-primary print:hidden" />
      <CardContent className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                booking.status === "CANCELLED"
                  ? "bg-danger-soft text-danger"
                  : booking.status === "PENDING"
                    ? "bg-warning-soft text-warning"
                    : "bg-success-soft text-success"
              }`}
            >
              <StatusIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Booking Receipt
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-heading">
                {booking.status === "CANCELLED"
                  ? "Booking Cancelled"
                  : "Your Appointment is Confirmed"}
              </h1>
              <p className="mt-1 font-mono text-xs text-muted">
                Ref: {booking.id}
              </p>
            </div>
          </div>

          <Badge variant={statusVariant} className="w-fit shrink-0 px-3 py-1">
            {booking.status}
          </Badge>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Provider
            </dt>
            <dd className="mt-1 text-sm font-medium text-heading">
              {providerName}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Service
            </dt>
            <dd className="mt-1 text-sm font-medium text-heading">
              {booking.service.title} (
              {formatDuration(booking.service.durationInMinutes)} &middot;{" "}
              {formatPriceFromCents(booking.service.price)})
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Date
            </dt>
            <dd className="mt-1 text-sm font-medium text-heading">
              {formattedDate}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Time
            </dt>
            <dd className="mt-1 text-sm font-medium text-heading">
              {startLabel} &ndash; {endLabel}{" "}
              <span className="font-normal text-muted">
                ({providerTimezone})
              </span>
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Client Name
            </dt>
            <dd className="mt-1 text-sm text-heading">{booking.clientName}</dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Client Email
            </dt>
            <dd className="mt-1 text-sm text-heading">{booking.clientEmail}</dd>
          </div>

          {booking.clientNotes ? (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Notes
              </dt>
              <dd className="mt-1.5 whitespace-pre-wrap rounded-[10px] border border-border bg-surface-elevated/60 p-3.5 text-sm text-heading">
                {booking.clientNotes}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 print:hidden">
          {booking.user.slug ? (
            <Link
              href={`/${booking.user.slug}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to {providerName}&apos;s Page</span>
            </Link>
          ) : (
            <span />
          )}
          <PrintReceiptButton />
        </div>
      </CardContent>
    </Card>
  );
}

function ConfirmationSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-6 p-8">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-14 print:bg-white print:py-4">
      <div className="mx-auto max-w-2xl">
        <Suspense fallback={<ConfirmationSkeleton />}>
          <ConfirmationContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
