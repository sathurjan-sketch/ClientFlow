import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarCog,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  XCircle,
} from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { PrintReceiptButton } from "@/components/public/PrintReceiptButton";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import {
  buildBookingWhatsAppConfirmation,
  buildWhatsAppUrl,
  formatSriLankanPhone,
  getPaymentStatusLabel,
  getServiceLocationLabel,
  getServicePaymentPolicyShortLabel,
} from "@/lib/sri-lanka";

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "primary",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "primary",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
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
      manageToken: true,
      clientName: true,
      clientPhone: true,
      clientEmail: true,
      clientNotes: true,
      currency: true,
      priceSnapshot: true,
      startTime: true,
      endTime: true,
      status: true,
      paymentStatus: true,
      service: {
        select: {
          title: true,
          durationInMinutes: true,
          locationType: true,
          locationDetails: true,
          paymentPolicy: true,
          depositAmount: true,
        },
      },
      user: {
        select: {
          name: true,
          slug: true,
          timezone: true,
          phone: true,
          businessAddress: true,
          mapUrl: true,
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const providerName = booking.user.name || booking.user.slug || "Provider";
  const providerTimezone = booking.user.timezone;
  const formattedDate = formatDateWithDayDDMMYYYY(
    booking.startTime,
    providerTimezone
  );
  const startLabel = formatUtcTimeInZone(booking.startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(booking.endTime, providerTimezone);
  const formattedPrice = formatPriceFromCents(
    booking.priceSnapshot,
    booking.currency
  );
  const statusVariant = STATUS_BADGE_VARIANT[booking.status] ?? "success";

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const managePath = `/booking/manage/${booking.manageToken}`;
  const manageFullUrl = appUrl ? `${appUrl}${managePath}` : managePath;

  const whatsAppMessage = buildBookingWhatsAppConfirmation({
    serviceTitle: booking.service.title,
    dateLabel: formattedDate,
    timeLabel: `${startLabel} - ${endLabel}`,
    formattedPrice,
    confirmationUrl: manageFullUrl,
  });

  const StatusIcon =
    booking.status === "CANCELLED"
      ? XCircle
      : booking.status === "PENDING"
        ? Clock
        : CheckCircle2;

  return (
    <Card className="overflow-hidden border-border print:border-zinc-300 print:shadow-none">
      <div className="bg-[#172554] px-6 py-4 text-white border-b-2 border-[#4F46E5] print:border-b print:border-zinc-300 print:bg-white print:text-[#172554] sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="inline-flex items-center">
            <span className="print:hidden">
              <ClientFlowLogo variant="horizontal" theme="dark" size="sm" />
            </span>
            <span className="hidden print:inline-flex">
              <ClientFlowLogo variant="horizontal" theme="light" size="sm" />
            </span>
          </Link>
          <span className="inline-flex items-center rounded-full border border-[#818CF8]/40 bg-[#4F46E5]/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#E0E7FF] print:border-zinc-300 print:bg-transparent print:text-[#172554]">
            Official Booking Receipt
          </span>
        </div>
      </div>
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
                  : booking.status === "COMPLETED"
                    ? "Appointment Completed"
                    : "Your Appointment is Confirmed"}
              </h1>
              <p className="mt-1 font-mono text-xs text-muted">
                Ref: {booking.id}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant} className="w-fit shrink-0 px-3 py-1">
              {booking.status.replace("_", "-")}
            </Badge>
            <Badge
              variant={
                PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ?? "outline"
              }
              className="w-fit shrink-0 px-3 py-1"
            >
              {getPaymentStatusLabel(booking.paymentStatus)}
            </Badge>
          </div>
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
            <dd className="mt-1 text-sm font-medium tabular-nums text-heading">
              {booking.service.title} (
              {formatDuration(booking.service.durationInMinutes)} &middot;{" "}
              {formattedPrice})
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-muted">
              {booking.service.paymentPolicy === "DEPOSIT_REQUIRED" &&
              booking.service.depositAmount > 0
                ? `Deposit required: ${formatPriceFromCents(
                    booking.service.depositAmount,
                    booking.currency
                  )}`
                : getServicePaymentPolicyShortLabel(
                    booking.service.paymentPolicy
                  )}{" "}
              &middot; Payment: {getPaymentStatusLabel(booking.paymentStatus)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Date
            </dt>
            <dd className="mt-1 text-sm font-medium tabular-nums text-heading">
              {formattedDate}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Time
            </dt>
            <dd className="mt-1 text-sm font-medium tabular-nums text-heading">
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
              Client Contact
            </dt>
            <dd className="mt-1 space-y-0.5 text-sm text-heading">
              {booking.clientPhone ? (
                <p>{formatSriLankanPhone(booking.clientPhone)}</p>
              ) : null}
              {booking.clientEmail ? <p>{booking.clientEmail}</p> : null}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Location Type
            </dt>
            <dd className="mt-1 flex items-center gap-1.5 text-sm text-heading">
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{getServiceLocationLabel(booking.service.locationType)}</span>
            </dd>
            {booking.service.locationDetails ? (
              <p className="mt-1 text-xs text-muted">
                {booking.service.locationDetails}
              </p>
            ) : null}
          </div>

          {booking.user.businessAddress || booking.user.mapUrl ? (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Address &amp; Directions
              </dt>
              <dd className="mt-1 space-y-1.5 text-sm text-heading">
                {booking.user.businessAddress ? (
                  <p>{booking.user.businessAddress}</p>
                ) : null}
                {booking.user.mapUrl ? (
                  <a
                    href={booking.user.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline print:hidden"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open in Google Maps</span>
                  </a>
                ) : null}
              </dd>
            </div>
          ) : null}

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
          <div className="flex flex-wrap items-center gap-2.5">
            {booking.user.slug ? (
              <Link
                href={`/${booking.user.slug}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to {providerName}&apos;s Page</span>
              </Link>
            ) : null}

            <Link
              href={managePath}
              className={buttonVariants({ variant: "secondary" })}
            >
              <CalendarCog className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Reschedule or Cancel</span>
            </Link>

            {booking.user.phone ? (
              <a
                href={buildWhatsAppUrl(booking.user.phone, whatsAppMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "primary" })}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Message Provider on WhatsApp</span>
              </a>
            ) : null}
          </div>

          <PrintReceiptButton />
        </div>
      </CardContent>
    </Card>
  );
}

function ConfirmationSkeleton() {
  return (
    <Card className="overflow-hidden border-border">
      <div className="h-14 w-full bg-[#172554]/90 border-b-2 border-[#4F46E5]" />
      <CardContent className="space-y-6 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-6">
          <div className="flex items-start gap-3.5">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-60" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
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
        <PublicLegalFooter />
      </div>
    </main>
  );
}
