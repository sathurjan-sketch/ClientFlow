"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  MessageCircle,
  MoreHorizontal,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { updateBookingStatusAction } from "@/actions/booking";
import type { DashboardBookingDetail } from "@/components/dashboard/BookingDetailModal";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { BookingStatus } from "@/generated/prisma/client";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import { buildWhatsAppUrl } from "@/lib/sri-lanka";

const BookingDetailModal = dynamic(
  () =>
    import("@/components/dashboard/BookingDetailModal").then(
      (m) => m.BookingDetailModal
    ),
  { ssr: false }
);

type BookingRowActionsProps = {
  booking: DashboardBookingDetail;
  providerId: string;
  providerTimezone: string;
  nowMs: number;
  compact?: boolean;
};

export function BookingRowActions({
  booking,
  providerId,
  providerTimezone,
  nowMs,
  compact = false,
}: BookingRowActionsProps) {
  const router = useRouter();
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "details" | "reschedule";
  }>({ open: false, mode: "details" });
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const startMs = new Date(booking.startTimeIso).getTime();
  const endMs = new Date(booking.endTimeIso).getTime();
  const isActive =
    booking.status === "CONFIRMED" || booking.status === "PENDING";
  const isFutureActive = isActive && startMs > nowMs;
  const canCancel = isActive && endMs > nowMs;

  function runStatus(status: BookingStatus) {
    setErrorMessage(null);
    setMenuOpen(false);
    startTransition(async () => {
      const result = await updateBookingStatusAction(booking.id, status);
      if (!result.success) {
        setErrorMessage(result.message);
        setConfirmCancelOpen(false);
        return;
      }
      setConfirmCancelOpen(false);
      router.refresh();
    });
  }

  const startDate = new Date(booking.startTimeIso);
  const formattedDate = formatDateWithDayDDMMYYYY(startDate, providerTimezone);
  const startLabel = formatUtcTimeInZone(startDate, providerTimezone);

  if (compact) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setModalState({ open: true, mode: "details" })}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Details</span>
          </Button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`More actions for ${booking.clientName}`}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-heading dark:border-white/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.10] dark:hover:text-white cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label="Booking actions"
                className="absolute right-0 z-30 mt-1.5 w-48 rounded-[12px] border border-border bg-surface p-1 shadow-[var(--shadow-popover)] dark:border-white/15"
              >
                {booking.clientPhone ? (
                  <a
                    href={buildWhatsAppUrl(
                      booking.clientPhone,
                      `Hi ${booking.clientName}, regarding your ${booking.serviceTitle} appointment on ${formattedDate} at ${startLabel}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-xs font-medium text-heading hover:bg-surface-elevated"
                  >
                    <MessageCircle
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>WhatsApp Client</span>
                  </a>
                ) : null}

                {booking.status === "PENDING" ? (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isPending}
                    onClick={() => runStatus("CONFIRMED")}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-heading hover:bg-surface-elevated cursor-pointer"
                  >
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-success"
                      aria-hidden="true"
                    />
                    <span>Confirm</span>
                  </button>
                ) : null}

                {isActive ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isPending}
                      onClick={() => runStatus("COMPLETED")}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-heading hover:bg-surface-elevated cursor-pointer"
                    >
                      <UserCheck
                        className="h-3.5 w-3.5 text-success"
                        aria-hidden="true"
                      />
                      <span>Mark Completed</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isPending}
                      onClick={() => runStatus("NO_SHOW")}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-heading hover:bg-surface-elevated cursor-pointer"
                    >
                      <UserX
                        className="h-3.5 w-3.5 text-warning"
                        aria-hidden="true"
                      />
                      <span>Mark No-Show</span>
                    </button>
                  </>
                ) : null}

                {isFutureActive ? (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isPending}
                    onClick={() => {
                      setMenuOpen(false);
                      setModalState({ open: true, mode: "reschedule" });
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-heading hover:bg-surface-elevated cursor-pointer"
                  >
                    <CalendarClock
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Reschedule</span>
                  </button>
                ) : null}

                {canCancel ? (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isPending}
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmCancelOpen(true);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-danger hover:bg-danger-soft cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cancel Booking</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {errorMessage ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {errorMessage}
          </p>
        ) : null}

        <Dialog
          open={confirmCancelOpen}
          onClose={() => setConfirmCancelOpen(false)}
          title="Cancel Appointment?"
          subtitle={booking.serviceTitle}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <Alert variant="warning">
              Cancel {booking.clientName}&apos;s appointment on {formattedDate}{" "}
              at {startLabel}? The slot will be released immediately.
            </Alert>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={() => setConfirmCancelOpen(false)}
              >
                Keep Booking
              </Button>
              <Button
                variant="danger-soft"
                size="sm"
                isLoading={isPending}
                onClick={() => runStatus("CANCELLED")}
              >
                Confirm Cancel
              </Button>
            </div>
          </div>
        </Dialog>

        <BookingDetailModal
          booking={booking}
          providerId={providerId}
          providerTimezone={providerTimezone}
          nowMs={nowMs}
          isOpen={modalState.open}
          initialMode={modalState.mode}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setModalState({ open: true, mode: "details" })}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Details</span>
        </Button>

        {booking.status === "PENDING" ? (
          <Button
            variant="primary"
            size="sm"
            disabled={isPending}
            onClick={() => runStatus("CONFIRMED")}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Confirm</span>
          </Button>
        ) : null}

        {isActive ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => runStatus("COMPLETED")}
            >
              <UserCheck
                className="h-3.5 w-3.5 text-success"
                aria-hidden="true"
              />
              <span>Complete</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => runStatus("NO_SHOW")}
            >
              <UserX
                className="h-3.5 w-3.5 text-warning"
                aria-hidden="true"
              />
              <span>No-Show</span>
            </Button>
          </>
        ) : null}

        {isFutureActive ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={isPending}
            onClick={() => setModalState({ open: true, mode: "reschedule" })}
          >
            <CalendarClock
              className="h-3.5 w-3.5 text-primary"
              aria-hidden="true"
            />
            <span>Reschedule</span>
          </Button>
        ) : null}

        {canCancel ? (
          <Button
            variant="danger-soft"
            size="sm"
            disabled={isPending}
            onClick={() => setConfirmCancelOpen(true)}
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel</span>
          </Button>
        ) : null}
      </div>

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}

      <Dialog
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        title="Cancel Appointment?"
        subtitle={booking.serviceTitle}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <Alert variant="warning">
            Cancel {booking.clientName}&apos;s appointment on {formattedDate} at{" "}
            {startLabel}? The slot will be released immediately.
          </Alert>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmCancelOpen(false)}
            >
              Keep Booking
            </Button>
            <Button
              variant="danger-soft"
              size="sm"
              isLoading={isPending}
              onClick={() => runStatus("CANCELLED")}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Dialog>

      {modalState.open ? (
        <BookingDetailModal
          booking={booking}
          providerId={providerId}
          providerTimezone={providerTimezone}
          nowMs={nowMs}
          isOpen
          initialMode={modalState.mode}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        />
      ) : null}
    </div>
  );
}
