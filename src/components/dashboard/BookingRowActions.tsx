"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { updateBookingStatusAction } from "@/actions/booking";
import {
  BookingDetailModal,
  type DashboardBookingDetail,
} from "@/components/dashboard/BookingDetailModal";
import { Button } from "@/components/ui/Button";
import type { BookingStatus } from "@/generated/prisma/client";

type BookingRowActionsProps = {
  booking: DashboardBookingDetail;
  providerId: string;
  providerTimezone: string;
  nowMs: number;
};

export function BookingRowActions({
  booking,
  providerId,
  providerTimezone,
  nowMs,
}: BookingRowActionsProps) {
  const router = useRouter();
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "details" | "reschedule";
  }>({ open: false, mode: "details" });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isPending, startTransition] = useTransition();

  const startMs = new Date(booking.startTimeIso).getTime();
  const endMs = new Date(booking.endTimeIso).getTime();
  const isActive =
    booking.status === "CONFIRMED" || booking.status === "PENDING";
  const isFutureActive = isActive && startMs > nowMs;

  function runStatus(status: BookingStatus) {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await updateBookingStatusAction(booking.id, status);
      if (!result.success) {
        setErrorMessage(result.message);
        setConfirmCancel(false);
        return;
      }
      setConfirmCancel(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {confirmCancel ? (
        <div className="flex flex-col items-start gap-2 rounded-[10px] border border-danger-border bg-danger-soft p-2.5 sm:items-end">
          <p className="text-xs font-medium text-danger">
            Cancel appointment with {booking.clientName}?
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="danger"
              size="sm"
              isLoading={isPending}
              onClick={() => runStatus("CANCELLED")}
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
              Keep
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          <Button
            variant="outline"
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
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => runStatus("COMPLETED")}
              >
                <UserCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                <span>Complete</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => runStatus("NO_SHOW")}
              >
                <UserX className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                <span>No-Show</span>
              </Button>
            </>
          ) : null}

          {isFutureActive ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setModalState({ open: true, mode: "reschedule" })}
            >
              <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Reschedule</span>
            </Button>
          ) : null}

          {isActive && endMs > nowMs ? (
            <Button
              variant="danger"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmCancel(true)}
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
          ) : null}
        </div>
      )}

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}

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
