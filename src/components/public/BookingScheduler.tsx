"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Clock, Globe } from "lucide-react";
import { createBookingAction } from "@/actions/booking";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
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
    currency: string;
  };
  enabledDaysOfWeek: number[];
};

type CalendarDay = {
  dateStr: string;
  displayDateDDMMYYYY: string;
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
      displayDateDDMMYYYY: `${d}/${m}/${y}`,
      dayOfWeek,
      weekdayLabel: weekdayFormatter.format(date),
      dayNumber: d,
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
      <EmptyState
        icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
        title="No availability configured"
        description={`${providerName} hasn't set weekly booking hours yet. Please check back later.`}
      />
    );
  }

  const bookingSteps = [
    { step: 1, label: "Service", status: "done" as const },
    {
      step: 2,
      label: "Date",
      status: selectedDate ? ("done" as const) : ("active" as const),
    },
    {
      step: 3,
      label: "Time",
      status: selectedSlot
        ? ("done" as const)
        : selectedDate
          ? ("active" as const)
          : ("upcoming" as const),
    },
    {
      step: 4,
      label: "Details",
      status: selectedSlot ? ("active" as const) : ("upcoming" as const),
    },
  ];

  const selectedDateDisplay = selectedDayInfo
    ? `${selectedDayInfo.weekdayLabel}, ${selectedDayInfo.displayDateDDMMYYYY}`
    : selectedDate;

  return (
    <div className="space-y-6">
      <nav aria-label="Booking progress">
        <Card>
          <CardContent className="p-3 sm:p-4">
            <ol className="grid grid-cols-4 gap-2">
              {bookingSteps.map(({ step, label, status }) => (
                <li key={step} className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                      status === "done"
                        ? "bg-primary text-primary-foreground"
                        : status === "active"
                          ? "border-2 border-primary bg-primary-soft text-primary"
                          : "border border-border bg-surface-elevated text-muted"
                    }`}
                  >
                    {status === "done" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      step
                    )}
                  </span>
                  <span
                    className={`truncate text-xs font-semibold sm:text-sm ${
                      status === "upcoming" ? "text-muted" : "text-heading"
                    }`}
                  >
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </nav>

      <Card>
        <CardHeader className="flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Select a Date</CardTitle>
            <CardDescription>Choose an available day below.</CardDescription>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Times shown in {providerTimezone}</span>
          </span>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6">
            {calendarDays.map((day) => {
              const isSelected = day.dateStr === selectedDate;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  disabled={!day.isEnabled}
                  onClick={() => handleSelectDate(day.dateStr)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[72px] flex-col items-center justify-center rounded-[12px] border px-2 py-2.5 text-center transition-all duration-150 ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-xs cursor-pointer"
                      : day.isEnabled
                        ? "border-border bg-surface text-heading hover:border-primary/60 hover:bg-primary-soft/40 cursor-pointer"
                        : "cursor-not-allowed border-border/50 bg-surface-elevated/50 text-muted/45"
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide">
                    {day.weekdayLabel}
                  </span>
                  <span className="mt-0.5 text-base font-semibold">
                    {day.dayNumber}
                  </span>
                  <span className="text-[11px] opacity-85">
                    {day.monthLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Select a Time</CardTitle>
            <CardDescription>
              Pick an available start time (12-hour AM/PM).
            </CardDescription>
          </div>
          {selectedDayInfo ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{selectedDateDisplay}</span>
            </span>
          ) : null}
        </CardHeader>

        <CardContent>
          {isLoadingSlots ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
            </div>
          ) : slotsError ? (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
            >
              {slotsError}
            </div>
          ) : slots.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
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
                    className={`min-h-[44px] rounded-[10px] border px-3 py-2 text-sm font-semibold transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-surface text-heading hover:border-primary/60 hover:bg-primary-soft/40"
                    }`}
                  >
                    {slot.providerTimeLabel}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSlot ? (
        <Card>
          <CardHeader>
            <CardTitle>Enter Your Details</CardTitle>
            <CardDescription>
              {service.title} ({formatDuration(service.durationInMinutes)} &middot;{" "}
              {formatPriceFromCents(service.price, service.currency)}) with{" "}
              {providerName} on{" "}
              <span className="font-semibold text-heading">
                {selectedDateDisplay}
              </span>{" "}
              at{" "}
              <span className="font-semibold text-heading">
                {selectedSlot.providerTimeLabel}
              </span>{" "}
              ({providerTimezone})
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form action={formAction} className="space-y-5" noValidate>
              <input type="hidden" name="serviceId" value={service.id} />
              <input
                type="hidden"
                name="startTimeIso"
                value={selectedSlotIso}
              />

              {state.message && !state.success ? (
                <div
                  role="alert"
                  className="rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                >
                  {state.message}
                </div>
              ) : null}

              {state.fieldErrors?.startTimeIso ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  {state.fieldErrors.startTimeIso}
                </p>
              ) : null}

              <Input
                id="clientName"
                name="clientName"
                type="text"
                label="Full Name"
                required
                minLength={2}
                maxLength={80}
                placeholder="Kavindu Perera"
                error={state.fieldErrors?.clientName}
              />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Input
                  id="clientPhone"
                  name="clientPhone"
                  type="tel"
                  label="WhatsApp / Mobile Number"
                  placeholder="077 123 4567"
                  hint="Sri Lankan 07X XXX XXXX, +94 7X XXX XXXX, or international number."
                  error={state.fieldErrors?.clientPhone}
                />

                <Input
                  id="clientEmail"
                  name="clientEmail"
                  type="email"
                  label="Email Address"
                  optional
                  placeholder="kavindu@example.com"
                  hint="Provide a mobile number, email address, or both."
                  error={state.fieldErrors?.clientEmail}
                />
              </div>

              <Textarea
                id="clientNotes"
                name="clientNotes"
                label="Notes"
                optional
                rows={3}
                maxLength={500}
                placeholder="Share any context or questions ahead of our session."
                error={state.fieldErrors?.clientNotes}
              />

              <div className="flex items-center justify-end border-t border-border pt-4">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={isPending}
                >
                  {isPending ? "Confirming..." : "Confirm Booking"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
