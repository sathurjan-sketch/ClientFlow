"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  Plus,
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
import {
  recordPaymentAction,
  updateBookingPaymentStatusAction,
} from "@/actions/payment";
import { invalidateSlotCache } from "@/components/booking/SlotPicker";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";

const SlotPicker = dynamic(
  () => import("@/components/booking/SlotPicker").then((m) => m.SlotPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-56" />,
  }
);
import type { BookingStatus, PaymentStatus } from "@/generated/prisma/client";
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
  getPaymentEntryTypeLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  normalizeCurrency,
} from "@/lib/sri-lanka";
import {
  PAYMENT_ENTRY_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type PaymentActionState,
} from "@/lib/validations/payment";

export type BookingPaymentRecordItem = {
  id: string;
  amount: number;
  currency: string;
  method: string;
  type: string;
  reference: string | null;
  notes: string | null;
  paidAtLabel: string;
};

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
  paymentStatus: string;
  source: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  clientNotes: string | null;
  manageToken: string;
  paymentRecords?: BookingPaymentRecordItem[];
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
  COMPLETED: "primary",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

const SOURCE_LABELS: Record<string, string> = {
  PUBLIC_LINK: "Public Link",
  MANUAL_PHONE: "Phone Call",
  WHATSAPP: "WhatsApp",
  WALK_IN: "Walk-In",
};

const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "primary",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
};

const INITIAL_PAYMENT_STATE: PaymentActionState = {
  success: false,
};

function formatMinorCentsForInput(cents: number, currency: string): string {
  if (cents <= 0) return "";
  if (normalizeCurrency(currency) === "LKR" && cents % 100 === 0) {
    return String(cents / 100);
  }
  return (cents / 100).toFixed(2);
}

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
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [paymentState, paymentFormAction, isPaymentPending] = useActionState(
    recordPaymentAction,
    INITIAL_PAYMENT_STATE
  );

  useEffect(() => {
    if (paymentState.success) {
      router.refresh();
    }
  }, [paymentState.success, router]);

  const paymentRecords = booking.paymentRecords ?? [];
  let netPaidCents = 0;
  for (const rec of paymentRecords) {
    netPaidCents += rec.type === "REFUND" ? -rec.amount : rec.amount;
  }
  netPaidCents = Math.max(0, netPaidCents);
  const remainingCents = Math.max(0, booking.priceSnapshot - netPaidCents);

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
        if (nextStatus === "CANCELLED") {
          invalidateSlotCache(booking.serviceId);
        }
        setConfirmCancel(false);
        router.refresh();
      }
    });
  }

  function handlePaymentStatusChange(nextStatus: PaymentStatus) {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBookingPaymentStatusAction(
        booking.id,
        nextStatus
      );
      setFeedback({ success: result.success, message: result.message });
      if (result.success) {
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
        invalidateSlotCache(booking.serviceId);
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
        className="fixed inset-0 bg-[#172B4D]/40 backdrop-blur-[2px] dark:bg-black/65"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Appointment details for ${booking.clientName}`}
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[16px] border border-border bg-surface p-6 shadow-xl dark:border-white/15"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}>
                {booking.status.replace("_", "-")}
              </Badge>
              <Badge
                variant={
                  PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ??
                  "outline"
                }
              >
                {getPaymentStatusLabel(booking.paymentStatus)}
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

          <section className="space-y-3 rounded-[12px] border border-border bg-surface-elevated/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-heading">
                  Payment &amp; Ledger
                </h3>
                <Badge
                  variant={
                    PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ??
                    "outline"
                  }
                >
                  {getPaymentStatusLabel(booking.paymentStatus)}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Update payment status"
                  value={booking.paymentStatus}
                  disabled={isPending}
                  onChange={(e) =>
                    handlePaymentStatusChange(e.target.value as PaymentStatus)
                  }
                  className="min-h-[36px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-heading focus:border-primary focus:outline-none"
                >
                  {PAYMENT_STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {getPaymentStatusLabel(statusOption)}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant={recordPaymentOpen ? "outline" : "primary"}
                  size="sm"
                  onClick={() => setRecordPaymentOpen((prev) => !prev)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {recordPaymentOpen ? "Hide Form" : "Record Payment"}
                  </span>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
              <span>
                Fee:{" "}
                <strong className="text-heading">{formattedPrice}</strong>
              </span>
              <span>
                Collected:{" "}
                <strong className="text-heading">
                  {formatPriceFromCents(netPaidCents, booking.currency)}
                </strong>
              </span>
              {remainingCents > 0 ? (
                <span>
                  Balance due:{" "}
                  <strong className="text-warning">
                    {formatPriceFromCents(remainingCents, booking.currency)}
                  </strong>
                </span>
              ) : null}
            </div>

            {recordPaymentOpen ? (
              <form
                action={paymentFormAction}
                className="space-y-3 rounded-[10px] border border-border bg-surface p-3.5"
                noValidate
              >
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="currency" value={booking.currency} />

                {paymentState.message ? (
                  <div
                    role={paymentState.success ? "status" : "alert"}
                    className={`rounded-[8px] border px-3 py-2 text-xs font-medium ${
                      paymentState.success
                        ? "border-success-border bg-success-soft text-success"
                        : "border-danger-border bg-danger-soft text-danger"
                    }`}
                  >
                    {paymentState.message}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select
                    id={`booking-pay-type-${booking.id}`}
                    name="type"
                    label="Type"
                    defaultValue="PAYMENT"
                    error={paymentState.fieldErrors?.type}
                  >
                    {PAYMENT_ENTRY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {getPaymentEntryTypeLabel(t)}
                      </option>
                    ))}
                  </Select>

                  <Select
                    id={`booking-pay-method-${booking.id}`}
                    name="method"
                    label="Method"
                    defaultValue="CASH"
                    error={paymentState.fieldErrors?.method}
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {getPaymentMethodLabel(m)}
                      </option>
                    ))}
                  </Select>

                  <Input
                    id={`booking-pay-amount-${booking.id}`}
                    name="amount"
                    type="number"
                    label={`Amount (${booking.currency})`}
                    step={
                      normalizeCurrency(booking.currency) === "LKR"
                        ? "1"
                        : "0.01"
                    }
                    min="0.01"
                    max="1000000"
                    required
                    defaultValue={formatMinorCentsForInput(
                      remainingCents > 0
                        ? remainingCents
                        : booking.priceSnapshot,
                      booking.currency
                    )}
                    error={paymentState.fieldErrors?.amount}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    id={`booking-pay-ref-${booking.id}`}
                    name="reference"
                    type="text"
                    label="Reference / Slip #"
                    optional
                    maxLength={120}
                    placeholder="Receipt or bank slip reference"
                    error={paymentState.fieldErrors?.reference}
                  />

                  <Input
                    id={`booking-pay-notes-${booking.id}`}
                    name="notes"
                    type="text"
                    label="Note"
                    optional
                    maxLength={300}
                    placeholder="Optional payment note"
                    error={paymentState.fieldErrors?.notes}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isPaymentPending}
                  >
                    {isPaymentPending ? "Recording..." : "Save Payment"}
                  </Button>
                </div>
              </form>
            ) : null}

            {paymentRecords.length > 0 ? (
              <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface">
                {paymentRecords.map((rec) => {
                  const formatted = formatPriceFromCents(
                    rec.amount,
                    rec.currency
                  );
                  return (
                    <li
                      key={rec.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-heading">
                          {getPaymentEntryTypeLabel(rec.type)} &middot;{" "}
                          {getPaymentMethodLabel(rec.method)}
                        </p>
                        <p className="truncate text-muted">
                          {rec.paidAtLabel}
                          {rec.reference ? ` · Ref: ${rec.reference}` : ""}
                          {rec.notes ? ` · ${rec.notes}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          rec.type === "REFUND" ? "text-danger" : "text-heading"
                        }`}
                      >
                        {rec.type === "REFUND" ? `-${formatted}` : formatted}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                No payment transactions logged for this booking yet.
              </p>
            )}
          </section>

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
                todayDateStr={formatDateYYYYMMDDInZone(
                  new Date(nowMs),
                  providerTimezone
                )}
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
                  className="border-red-600 bg-red-600 text-white hover:bg-red-700"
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
