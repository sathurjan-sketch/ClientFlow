"use client";

import { useState, useTransition } from "react";
import { cancelBookingAction } from "@/actions/booking";

type BookingRowActionsProps = {
  bookingId: string;
  clientName: string;
};

export function BookingRowActions({
  bookingId,
  clientName,
}: BookingRowActionsProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    if (
      !window.confirm(
        `Cancel the appointment with ${clientName}? This action cannot be undone.`
      )
    ) {
      return;
    }

    setErrorMessage(null);
    startTransition(async () => {
      const result = await cancelBookingAction(bookingId);
      if (!result.success) {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button
        type="button"
        onClick={handleCancel}
        disabled={isPending}
        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
      >
        {isPending ? "Cancelling..." : "Cancel Booking"}
      </button>

      {errorMessage ? (
        <p
          role="alert"
          className="text-xs text-red-600 dark:text-red-400"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
