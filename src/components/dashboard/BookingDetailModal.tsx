"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  StickyNote,
  UserCheck,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import {
  rescheduleBookingAction,
  updateBookingStatusAction,
} from "@/actions/booking";
import { SlotPicker } from "@/components/booking/SlotPicker";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import type { BookingStatus } from "@/generated/prisma/client";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import {
  formatDateWithDayDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
  type TimeSlot,
} from "@/lib/slots";
import { buildWhatsAppUrl, formatSriLankanPhone } from "@/lib/sri-lanka";

export type DashboardBookingDetail = {
  id: string;
  serviceId: string;
  serviceTitle: string;
  durationInMinutes: number;
  currency: string;
  priceSnapshot: number;
  startTimeIso: string;
  endTimeIso: string;
  status: string;
  source: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  clientNotes: string | null;
  manageToken: string;
};

type BookingDetailModalProps = {
  booking: DashboardBookingDetail;
  providerId: string;
  providerTimezone: string;
  nowMs: number;
  isOpen: boolean;
  initialMode?: "details" | "reschedule";
  onClose: () => void;
};

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "teal",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

const SOURCE_LABELS: Record<string, string> = {
  PUBLIC_LINK: "Public Link",
  MANUAL_PHONE: "Phone Call",
  WHATSAPP: "WhatsApp",
  WALK_IN: "Walk-In",
};

export function BookingDetailModal({
  booking,
  providerId,
  providerTimezone,
  nowMs,
  isOpen,
  initialMode = "details",
  onClose,
}: BookingDetailModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <BookingDetailModalBody
      booking={booking}
      providerId={providerId}
      providerTimezone={providerTimezone}
      nowMs={nowMs}
      initialMode={initialMode}
      onClose={onClose}
    />
  );
}

function BookingDetailModalBody({
  booking,
  providerId,
  providerTimezone,
  nowMs,
  initialMode,
  onClose,
}: {
  booking: DashboardBookingDetail;
  providerId: string;
  providerTimezone: string;
  nowMs: number;
  initialMode: "details" | "reschedule";
  onClose: () => void;
}) {
  const router = useRouter();
  const [rescheduleMode, setRescheduleMode] = useState(
    initialMode === "reschedule"
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const startDateObj = new Date(booking.startTimeIso);
  const endDateObj = new Date(booking.endTimeIso);

  const [selectedDate, setSelectedDate] = useState(() =>
    formatDateYYYYMMDDInZone(startDateObj, providerTimezone)
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const formattedDate = formatDateWithDayDDMMYYYY(
    startDateObj,
    providerTimezone
  );
  const startLabel = formatUtcTimeInZone(startDateObj, providerTimezone);
  const endLabel = formatUtcTimeInZone(endDateObj, providerTimezone);
  const formattedPrice = formatPriceFromCents(
    booking.priceSnapshot,
    booking.currency
  );
  const formattedPhone = formatSriLankanPhone(booking.clientPhone);

  const isActiveFuture =
    (booking.status === "CONFIRMED" || booking.status === "PENDING") &&
    startDateObj.getTime() > nowMs;
  const isActive =
    booking.status === "CONFIRMED" || booking.status === "PENDING";

  function handleStatusUpdate(nextStatus: BookingStatus) {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBookingStatusAction(booking.id, nextStatus);
      setFeedback({ success: result.success, message: result.message });
      if (result.success) {
        setConfirmCancel(false);
        router.refresh();
      }
    });
  }

  function handleRescheduleSubmit() {
    if (!selectedSlot) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await rescheduleBookingAction(
        booking.id,
        selectedSlot.startTimeIso
      );
      setFeedback({ success: result.success, message: result.message });
      if (result.success) {
        setRescheduleMode(false);
        setSelectedSlot(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close booking details"
        onClick={onClose}
        className="fixed inset-0 bg-heading/45 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Appointment details for ${booking.clientName}`}
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[16px] border border-border bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}>
                {booking.status.replace("_", "-")}
              </Badge>
              <Badge variant="outline">
                {SOURCE_LABELS[booking.source] ?? booking.source}
              </Badge>
            </div>
            <h2 className="text-lg font-semibold text-heading">
              {booking.clientName}
            </h2>
            <p className="font-mono text-xs text-muted">Ref: {booking.id}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-muted hover:bg-surface-elevated hover:text-heading cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {feedback ? (
            <div
              role={feedback.success ? "status" : "alert"}
              className={`rounded-[10px] border px-4 py-3 text-sm font-medium ${
                feedback.success
                  ? "border-success-border bg-success-soft text-success"
                  : "border-danger-border bg-danger-soft text-danger"
              }`}
            >
              {feedback.message}
            </div>
          ) : null}

          <dl className="grid grid-cols-1 gap-4 rounded-[12px] border border-border bg-surface-elevated/40 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Service
              </dt>
              <dd className="mt-1 text-sm font-semibold text-heading">
                {booking.serviceTitle}
              </dd>
              <dd className="text-xs text-muted">
                {formatDuration(booking.durationInMinutes)} &middot;{" "}
                {formattedPrice}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Date &amp; Time
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-heading">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{formattedDate}</span>
              </dd>
              <dd className="text-xs text-muted">
                {startLabel} &ndash; {endLabel} ({providerTimezone})
              </dd>
            </div>

            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Client Contact
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                {formattedPhone ? (
                  <span className="inline-flex items-center gap-1.5 text-heading">
                    <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{formattedPhone}</span>
                  </span>
                ) : null}
                {booking.clientEmail ? (
                  <a
                    href={`mailto:${booking.clientEmail}`}
                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{booking.clientEmail}</span>
                  </a>
                ) : null}
              </dd>
            </div>

            {booking.clientNotes ? (
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Notes
                </dt>
                <dd className="mt-1 flex items-start gap-2 text-xs leading-relaxed text-heading">
                  <StickyNote
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  <span>{booking.clientNotes}</span>
                </dd>
              </div>
            ) : null}
          </dl>

          {rescheduleMode && isActiveFuture ? (
            <div className="space-y-4 rounded-[12px] border border-primary-border bg-primary-soft/20 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-heading">
                  Select New Date &amp; Time
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRescheduleMode(false)}
                >
                  Back
                </Button>
              </div>

              <SlotPicker
                providerId={providerId}
                serviceId={booking.serviceId}
                providerTimezone={providerTimezone}
                manageToken={booking.manageToken}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                selectedSlotIso={selectedSlot?.startTimeIso ?? ""}
                onSelectSlot={setSelectedSlot}
              />

              <div className="flex justify-end gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                  disabled={!selectedSlot}
                  onClick={handleRescheduleSubmit}
                >
                  {isPending ? "Rescheduling..." : "Confirm Reschedule"}
                </Button>
              </div>
            </div>
          ) : null}

          {confirmCancel ? (
            <div className="rounded-[12px] border border-danger-border bg-danger-soft p-4">
              <p className="text-xs font-semibold text-danger">
                Cancel this appointment with {booking.clientName}? The slot will
                be released immediately.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={isPending}
                  onClick={() => handleStatusUpdate("CANCELLED")}
                  className="bg-danger text-white hover:opacity-90"
                >
                  Confirm Cancel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setConfirmCancel(false)}
                >
                  Keep Booking
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              {booking.clientPhone ? (
                <a
                  href={buildWhatsAppUrl(
                    booking.clientPhone,
                    `Hi ${booking.clientName}, regarding your ${booking.serviceTitle} appointment on ${formattedDate} at ${startLabel}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              ) : null}

              <CopyLinkButton
                path={`/booking/manage/${booking.manageToken}`}
                label="Copy Guest Link"
                copiedLabel="Copied"
                variant="outline"
                size="sm"
              />

              <Link
                href={`/booking/confirmation/${booking.id}`}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Receipt</span>
              </Link>

              {booking.status === "PENDING" ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatusUpdate("CONFIRMED")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm</span>
                </Button>
              ) : null}

              {isActive ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatusUpdate("COMPLETED")}
                >
                  <UserCheck className="h-4 w-4 text-success" aria-hidden="true" />
                  <span>Complete</span>
                </Button>
              ) : null}

              {isActive ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatusUpdate("NO_SHOW")}
                >
                  <UserX className="h-4 w-4 text-warning" aria-hidden="true" />
                  <span>No-Show</span>
                </Button>
              ) : null}

              {isActiveFuture && !rescheduleMode ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setRescheduleMode(true)}
                >
                  <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Reschedule</span>
                </Button>
              ) : null}

              {isActive && endDateObj.getTime() > nowMs ? (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setConfirmCancel(true)}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Cancel</span>
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
