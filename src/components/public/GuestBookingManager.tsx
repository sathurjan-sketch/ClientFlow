"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
  XCircle,
} from "lucide-react";
import {
  cancelGuestBookingAction,
  rescheduleGuestBookingAction,
} from "@/actions/booking";
import { invalidateSlotCache } from "@/components/booking/SlotPicker";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const SlotPicker = dynamic(
  () => import("@/components/booking/SlotPicker").then((m) => m.SlotPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-56" />,
  }
);
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import {
  formatDateWithDayDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
  type TimeSlot,
} from "@/lib/slots";
import {
  buildWhatsAppUrl,
  formatSriLankanPhone,
  getPaymentStatusLabel,
  getServiceLocationLabel,
  getServicePaymentPolicyShortLabel,
} from "@/lib/sri-lanka";

export type GuestBookingData = {
  id: string;
  manageToken: string;
  status: string;
  paymentStatus: string;
  startTimeIso: string;
  endTimeIso: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  clientNotes: string | null;
  currency: string;
  priceSnapshot: number;
  service: {
    id: string;
    title: string;
    durationInMinutes: number;
    locationType: string;
    locationDetails: string | null;
    paymentPolicy: string;
    depositAmount: number;
    maxHorizonDays: number;
  };
  provider: {
    id: string;
    name: string;
    slug: string | null;
    timezone: string;
    phone: string | null;
    businessAddress: string | null;
    mapUrl: string | null;
    cancellationNoticeHours: number;
    enabledDaysOfWeek: number[];
  };
};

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

export function GuestBookingManager({
  booking,
  nowMs,
}: {
  booking: GuestBookingData;
  nowMs: number;
}) {
  const router = useRouter();
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() =>
    formatDateYYYYMMDDInZone(
      new Date(booking.startTimeIso),
      booking.provider.timezone
    )
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const startDate = new Date(booking.startTimeIso);
  const endDate = new Date(booking.endTimeIso);
  const tz = booking.provider.timezone;
  const formattedDate = formatDateWithDayDDMMYYYY(startDate, tz);
  const startLabel = formatUtcTimeInZone(startDate, tz);
  const endLabel = formatUtcTimeInZone(endDate, tz);
  const formattedPrice = formatPriceFromCents(
    booking.priceSnapshot,
    booking.currency
  );

  const hoursUntilStart = (startDate.getTime() - nowMs) / 3_600_000;
  const isModifiableStatus =
    booking.status === "CONFIRMED" || booking.status === "PENDING";
  const isFuture = startDate.getTime() > nowMs;
  const withinPolicyWindow =
    hoursUntilStart >= booking.provider.cancellationNoticeHours;
  const canModify = isModifiableStatus && isFuture && withinPolicyWindow;

  function handleReschedule() {
    if (!selectedSlot) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await rescheduleGuestBookingAction(
        booking.manageToken,
        selectedSlot.startTimeIso
      );
      setFeedback({ success: result.success, message: result.message });
      if (result.success) {
        invalidateSlotCache(booking.service.id);
        setRescheduleOpen(false);
        setSelectedSlot(null);
        router.refresh();
      }
    });
  }

  function handleCancel() {
    setFeedback(null);
    startTransition(async () => {
      const result = await cancelGuestBookingAction(booking.manageToken);
      setFeedback({ success: result.success, message: result.message });
      if (result.success) {
        invalidateSlotCache(booking.service.id);
        setConfirmCancelOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {booking.provider.slug ? (
        <Link
          href={`/${booking.provider.slug}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to {booking.provider.name}</span>
        </Link>
      ) : null}

      <Card className="overflow-hidden border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4F46E5] bg-[#172554] px-6 py-3.5 text-white sm:px-8">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E0E7FF]">
            Manage Appointment
          </span>
          <span className="font-mono text-[11px] tabular-nums text-white/80">
            Ref: {booking.id}
          </span>
        </div>
        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-heading">
                {booking.service.title}
              </h1>
              <p className="mt-1 text-sm text-muted">
                with {booking.provider.name}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}
                className="w-fit shrink-0 px-3 py-1"
              >
                {booking.status.replace("_", "-")}
              </Badge>
              <Badge
                variant={
                  PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ??
                  "outline"
                }
                className="w-fit shrink-0 px-3 py-1"
              >
                {getPaymentStatusLabel(booking.paymentStatus)}
              </Badge>
            </div>
          </div>

          {feedback ? (
            <div
              role={feedback.success ? "status" : "alert"}
              className={`flex items-start gap-2.5 rounded-[10px] border px-4 py-3 text-sm font-medium ${
                feedback.success
                  ? "border-success-border bg-success-soft text-success"
                  : "border-danger-border bg-danger-soft text-danger"
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feedback.message}</span>
            </div>
          ) : null}

          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Date &amp; Time
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold tabular-nums text-heading">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {formattedDate} &middot; {startLabel} &ndash; {endLabel}
                </span>
              </dd>
              <dd className="mt-0.5 text-xs text-muted">({tz})</dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Service &amp; Fee
              </dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-heading">
                {formatDuration(booking.service.durationInMinutes)} &middot;{" "}
                {formattedPrice}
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
                Booked For
              </dt>
              <dd className="mt-1 text-sm font-medium text-heading">
                {booking.clientName}
              </dd>
              <dd className="text-xs text-muted">
                {[
                  booking.clientPhone
                    ? formatSriLankanPhone(booking.clientPhone)
                    : null,
                  booking.clientEmail,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Location
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm text-heading">
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>
                  {getServiceLocationLabel(booking.service.locationType)}
                </span>
              </dd>
              {booking.provider.businessAddress ? (
                <dd className="mt-0.5 text-xs text-muted">
                  {booking.provider.businessAddress}
                </dd>
              ) : null}
              {booking.provider.mapUrl ? (
                <a
                  href={booking.provider.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Directions</span>
                </a>
              ) : null}
            </div>
          </dl>

          <div className="flex items-start gap-2.5 rounded-[12px] border border-border bg-surface-elevated/50 px-4 py-3 text-xs text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Policy:</strong> Online rescheduling and cancellation are
              available up to{" "}
              <span className="font-semibold text-heading">
                {booking.provider.cancellationNoticeHours} hours
              </span>{" "}
              before the scheduled start time.
            </p>
          </div>

          {canModify ? (
            <div className="space-y-4 border-t border-border pt-5">
              {rescheduleOpen ? (
                <div className="space-y-4 rounded-[12px] border border-primary-border bg-primary-soft/20 p-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-heading">
                      Pick a New Date &amp; Time
                    </h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRescheduleOpen(false);
                        setSelectedSlot(null);
                      }}
                    >
                      Close
                    </Button>
                  </div>

                  <SlotPicker
                    providerId={booking.provider.id}
                    serviceId={booking.service.id}
                    providerTimezone={booking.provider.timezone}
                    manageToken={booking.manageToken}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    selectedSlotIso={selectedSlot?.startTimeIso ?? ""}
                    onSelectSlot={setSelectedSlot}
                    enabledDaysOfWeek={booking.provider.enabledDaysOfWeek}
                    maxDays={booking.service.maxHorizonDays}
                    todayDateStr={formatDateYYYYMMDDInZone(new Date(nowMs), tz)}
                  />

                  <div className="flex justify-end">
                    <Button
                      variant="primary"
                      isLoading={isPending}
                      disabled={!selectedSlot}
                      onClick={handleReschedule}
                    >
                      {isPending ? "Updating..." : "Confirm Reschedule"}
                    </Button>
                  </div>
                </div>
              ) : confirmCancelOpen ? (
                <div className="rounded-[12px] border border-danger-border bg-danger-soft p-4">
                  <p className="text-sm font-semibold text-danger">
                    Cancel this appointment? Your slot will be released
                    immediately.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <Button
                      variant="danger"
                      size="sm"
                      isLoading={isPending}
                      onClick={handleCancel}
                      className="border-red-600 bg-red-600 text-white hover:bg-red-700"
                    >
                      Confirm Cancellation
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setConfirmCancelOpen(false)}
                    >
                      Keep Appointment
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      variant="primary"
                      onClick={() => setRescheduleOpen(true)}
                    >
                      <CalendarClock className="h-4 w-4" aria-hidden="true" />
                      <span>Reschedule Appointment</span>
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setConfirmCancelOpen(true)}
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Cancel Appointment</span>
                    </Button>
                  </div>

                  {booking.provider.phone ? (
                    <a
                      href={buildWhatsAppUrl(
                        booking.provider.phone,
                        `Hi ${booking.provider.name}, I have a question about my booking (${formattedDate} at ${startLabel}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>WhatsApp Provider</span>
                    </a>
                  ) : null}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <p className="text-sm text-muted">
                {booking.status === "CANCELLED"
                  ? "This booking has been cancelled."
                  : !isFuture || !isModifiableStatus
                    ? "This booking can no longer be modified online."
                    : `Online changes close ${booking.provider.cancellationNoticeHours} hours before your appointment. Please message the provider directly.`}
              </p>

              {booking.provider.phone ? (
                <a
                  href={buildWhatsAppUrl(
                    booking.provider.phone,
                    `Hi ${booking.provider.name}, regarding my appointment on ${formattedDate} at ${startLabel}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "primary" })}
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Contact on WhatsApp</span>
                </a>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
