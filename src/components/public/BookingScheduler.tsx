"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createBookingAction } from "@/actions/booking";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import type { TimeSlot } from "@/lib/slots";
import type { BookingActionState } from "@/lib/validations/booking";

type BookingSchedulerProps = {
  providerId: string;
  providerName: string;
  providerTimezone: string;
  service: {
    id: string;
    title: string;
    durationInMinutes: number;
    price: number;
  };
  enabledDaysOfWeek: number[];
};

type CalendarDay = {
  dateStr: string;
  dayOfWeek: number;
  weekdayLabel: string;
  dayNumber: string;
  monthLabel: string;
  isEnabled: boolean;
};

const INITIAL_STATE: BookingActionState = {
  success: false,
};

function getTodayDateStringInZone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
}

function buildNext30Days(
  providerTimezone: string,
  enabledDaysOfWeek: number[]
): CalendarDay[] {
  const todayStr = getTodayDateStringInZone(providerTimezone);
  const [yearStr, monthStr, dayStr] = todayStr.split("-");
  const baseYear = Number(yearStr);
  const baseMonth = Number(monthStr);
  const baseDay = Number(dayStr);

  const enabledSet = new Set(enabledDaysOfWeek);
  const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  const monthFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  });

  const days: CalendarDay[] = [];
  for (let offset = 0; offset < 30; offset += 1) {
    const date = new Date(Date.UTC(baseYear, baseMonth - 1, baseDay + offset));
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    const dayOfWeek = date.getUTCDay();

    days.push({
      dateStr: `${y}-${m}-${d}`,
      dayOfWeek,
      weekdayLabel: weekdayFormatter.format(date),
      dayNumber: String(date.getUTCDate()),
      monthLabel: monthFormatter.format(date),
      isEnabled: enabledSet.has(dayOfWeek),
    });
  }

  return days;
}

export function BookingScheduler({
  providerId,
  providerName,
  providerTimezone,
  service,
  enabledDaysOfWeek,
}: BookingSchedulerProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createBookingAction,
    INITIAL_STATE
  );

  const calendarDays = useMemo(
    () => buildNext30Days(providerTimezone, enabledDaysOfWeek),
    [providerTimezone, enabledDaysOfWeek]
  );

  const [selectedDate, setSelectedDate] = useState<string>(
    () => calendarDays.find((day) => day.isEnabled)?.dateStr ?? ""
  );
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState<boolean>(() =>
    calendarDays.some((day) => day.isEnabled)
  );
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlotIso, setSelectedSlotIso] = useState<string>("");

  function handleSelectDate(dateStr: string) {
    if (dateStr === selectedDate) {
      return;
    }
    setSelectedDate(dateStr);
    setSelectedSlotIso("");
    setSlotsError(null);
    setIsLoadingSlots(true);
  }

  useEffect(() => {
    if (state.success && state.bookingId) {
      router.push(`/booking/confirmation/${state.bookingId}`);
    }
  }, [state.success, state.bookingId, router]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    const controller = new AbortController();

    const params = new URLSearchParams({
      providerId,
      serviceId: service.id,
      date: selectedDate,
    });

    fetch(`/api/public/slots?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as {
          slots?: TimeSlot[];
          error?: string;
        };
        if (!response.ok) {
          throw new Error(data.error || "Unable to load available slots.");
        }
        setSlotsError(null);
        setSlots(data.slots ?? []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setSlots([]);
        setSlotsError(
          error instanceof Error
            ? error.message
            : "Unable to load available slots."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingSlots(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [providerId, service.id, selectedDate]);

  const selectedSlot = slots.find(
    (slot) => slot.startTimeIso === selectedSlotIso
  );
  const selectedDayInfo = calendarDays.find(
    (day) => day.dateStr === selectedDate
  );

  if (enabledDaysOfWeek.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          No availability configured
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {providerName} hasn&apos;t set weekly booking hours yet. Please check
          back later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            1. Select a Date
          </h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Times shown in {providerTimezone}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
          {calendarDays.map((day) => {
            const isSelected = day.dateStr === selectedDate;
            return (
              <button
                key={day.dateStr}
                type="button"
                disabled={!day.isEnabled}
                onClick={() => handleSelectDate(day.dateStr)}
                aria-pressed={isSelected}
                className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-colors ${
                  isSelected
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : day.isEnabled
                      ? "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
                      : "cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300 dark:border-zinc-800/60 dark:bg-zinc-950/40 dark:text-zinc-600"
                }`}
              >
                <span className="text-[11px] font-medium uppercase">
                  {day.weekdayLabel}
                </span>
                <span className="mt-0.5 text-base font-semibold">
                  {day.dayNumber}
                </span>
                <span className="text-[11px] opacity-80">{day.monthLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            2. Select a Time
          </h2>
          {selectedDayInfo ? (
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {selectedDayInfo.weekdayLabel}, {selectedDayInfo.monthLabel}{" "}
              {selectedDayInfo.dayNumber}
            </span>
          ) : null}
        </div>

        <div className="mt-4">
          {isLoadingSlots ? (
            <div className="grid animate-pulse grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            </div>
          ) : slotsError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {slotsError}
            </div>
          ) : slots.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              No available time slots on this date. Please choose another day.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {slots.map((slot) => {
                const isSelected = slot.startTimeIso === selectedSlotIso;
                return (
                  <button
                    key={slot.startTimeIso}
                    type="button"
                    onClick={() => setSelectedSlotIso(slot.startTimeIso)}
                    aria-pressed={isSelected}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {slot.providerTimeLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {selectedSlot ? (
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              3. Enter Your Details
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {service.title} ({formatDuration(service.durationInMinutes)} &middot;{" "}
              {formatPriceFromCents(service.price)}) with {providerName} on{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {selectedDayInfo
                  ? `${selectedDayInfo.weekdayLabel}, ${selectedDayInfo.monthLabel} ${selectedDayInfo.dayNumber}`
                  : selectedDate}
              </span>{" "}
              at{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {selectedSlot.providerTimeLabel}
              </span>{" "}
              ({providerTimezone})
            </p>
          </div>

          <form action={formAction} className="mt-5 space-y-5" noValidate>
            <input type="hidden" name="serviceId" value={service.id} />
            <input
              type="hidden"
              name="startTimeIso"
              value={selectedSlotIso}
            />

            {state.message && !state.success ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                {state.message}
              </div>
            ) : null}

            {state.fieldErrors?.startTimeIso ? (
              <p
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {state.fieldErrors.startTimeIso}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="clientName"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  Full Name
                </label>
                <input
                  id="clientName"
                  name="clientName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Alex Morgan"
                  aria-invalid={Boolean(state.fieldErrors?.clientName)}
                  aria-describedby={
                    state.fieldErrors?.clientName
                      ? "clientName-error"
                      : undefined
                  }
                  className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
                />
                {state.fieldErrors?.clientName ? (
                  <p
                    id="clientName-error"
                    className="mt-1.5 text-sm text-red-600 dark:text-red-400"
                  >
                    {state.fieldErrors.clientName}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="clientEmail"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  Email Address
                </label>
                <input
                  id="clientEmail"
                  name="clientEmail"
                  type="email"
                  required
                  placeholder="alex@example.com"
                  aria-invalid={Boolean(state.fieldErrors?.clientEmail)}
                  aria-describedby={
                    state.fieldErrors?.clientEmail
                      ? "clientEmail-error"
                      : undefined
                  }
                  className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
                />
                {state.fieldErrors?.clientEmail ? (
                  <p
                    id="clientEmail-error"
                    className="mt-1.5 text-sm text-red-600 dark:text-red-400"
                  >
                    {state.fieldErrors.clientEmail}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="clientNotes"
                className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Notes{" "}
                <span className="font-normal text-zinc-500 dark:text-zinc-400">
                  (optional)
                </span>
              </label>
              <textarea
                id="clientNotes"
                name="clientNotes"
                rows={3}
                maxLength={500}
                placeholder="Share any context or questions ahead of our session."
                aria-invalid={Boolean(state.fieldErrors?.clientNotes)}
                aria-describedby={
                  state.fieldErrors?.clientNotes
                    ? "clientNotes-error"
                    : undefined
                }
                className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
              />
              {state.fieldErrors?.clientNotes ? (
                <p
                  id="clientNotes-error"
                  className="mt-1.5 text-sm text-red-600 dark:text-red-400"
                >
                  {state.fieldErrors.clientNotes}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {isPending ? "Confirming..." : "Confirm Booking"}
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
