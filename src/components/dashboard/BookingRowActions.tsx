"use client";

import { useState, useTransition } from "react";
import { XCircle } from "lucide-react";
import { cancelBookingAction } from "@/actions/booking";
import { Button } from "@/components/ui/Button";

type BookingRowActionsProps = {
  bookingId: string;
  clientName: string;
};

export function BookingRowActions({
  bookingId,
  clientName,
}: BookingRowActionsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await cancelBookingAction(bookingId);
      if (!result.success) {
        setErrorMessage(result.message);
        setConfirmOpen(false);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {confirmOpen ? (
        <div className="flex flex-col items-start gap-2 rounded-[10px] border border-danger-border bg-danger-soft p-2.5 sm:items-end">
          <p className="text-xs font-medium text-danger">
            Cancel appointment with {clientName}?
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="danger"
              size="sm"
              isLoading={isPending}
              onClick={handleConfirmCancel}
              className="bg-danger text-white hover:opacity-90"
            >
              {isPending ? "Cancelling..." : "Confirm Cancel"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmOpen(false)}
            >
              Keep
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="danger"
          size="sm"
          onClick={() => setConfirmOpen(true)}
          disabled={isPending}
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
          <span>Cancel Booking</span>
        </Button>
      )}

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
