"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
} from "lucide-react";
import { createScheduleOverrideAction } from "@/actions/availability";
import {
  formatYYYYMMDDToDDMMYYYY,
} from "@/components/booking/SlotPicker";
import {
  BookingDetailModal,
  type DashboardBookingDetail,
} from "@/components/dashboard/BookingDetailModal";
import {
  NewBookingModal,
  type ManualBookingServiceOption,
} from "@/components/dashboard/NewBookingModal";
import type { ScheduleOverrideItem } from "@/components/dashboard/ScheduleForm";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { formatUtcTimeInZone } from "@/lib/slots";
import {
  formatTime24To12,
  type ScheduleOverrideActionState,
} from "@/lib/validations/availability";

export type CalendarBookingItem = DashboardBookingDetail & {
  dateStr: string;
};

type ProviderCalendarProps = {
  providerId: string;
  providerTimezone: string;
  todayDateStr: string;
  nowMs: number;
  services: ManualBookingServiceOption[];
  enabledDaysOfWeek: number[];
  bookings: CalendarBookingItem[];
  overrides: ScheduleOverrideItem[];
};

type CalendarViewMode = "day" | "week" | "month" | "agenda";

const INITIAL_OVERRIDE_STATE: ScheduleOverrideActionState = {
  success: false,
};

const TIME_OPTIONS: readonly string[] = Array.from(
  { length: 24 * 4 },
  (_, index) => {
    const hours = Math.floor(index / 4);
    const minutes = (index % 4) * 15;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }
);

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "teal",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

function parseDateStrToUtcNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function formatUtcNoonToDateStr(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const dt = parseDateStrToUtcNoon(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcNoonToDateStr(dt);
}

function getMondayOfWeek(dateStr: string): string {
  const dt = parseDateStrToUtcNoon(dateStr);
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateStr(dateStr, offsetToMonday);
}

function getWeekdayShort(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(parseDateStrToUtcNoon(dateStr));
}

function getMonthHeading(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseDateStrToUtcNoon(dateStr));
}

export function ProviderCalendar({
  providerId,
  providerTimezone,
  todayDateStr,
  nowMs,
  services,
  enabledDaysOfWeek,
  bookings,
  overrides,
}: ProviderCalendarProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>("week");
  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [activeBooking, setActiveBooking] =
    useState<CalendarBookingItem | null>(null);
  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, CalendarBookingItem[]>();
    for (const booking of bookings) {
      const list = map.get(booking.dateStr) ?? [];
      list.push(booking);
      map.set(booking.dateStr, list);
    }
    return map;
  }, [bookings]);

  const overridesByDate = useMemo(() => {
    const map = new Map<string, ScheduleOverrideItem[]>();
    for (const ov of overrides) {
      const list = map.get(ov.date) ?? [];
      list.push(ov);
      map.set(ov.date, list);
    }
    return map;
  }, [overrides]);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(selectedDate);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(monday, i));
  }, [selectedDate]);

  const monthGridDays = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const firstOfMonthStr = `${y}-${String(m).padStart(2, "0")}-01`;
    const gridStart = getMondayOfWeek(firstOfMonthStr);
    return Array.from({ length: 42 }, (_, i) => ({
      dateStr: addDaysToDateStr(gridStart, i),
      inMonth:
        Number(addDaysToDateStr(gridStart, i).split("-")[1]) === m,
    }));
  }, [selectedDate]);

  const agendaDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => addDaysToDateStr(selectedDate, i))
      .map((dateStr) => ({
        dateStr,
        dayBookings: bookingsByDate.get(dateStr) ?? [],
        dayOverrides: overridesByDate.get(dateStr) ?? [],
      }))
      .filter(
        (day) =>
          day.dateStr === selectedDate ||
          day.dayBookings.length > 0 ||
          day.dayOverrides.length > 0
      );
  }, [selectedDate, bookingsByDate, overridesByDate]);

  function stepDate(direction: -1 | 1) {
    if (viewMode === "day") {
      setSelectedDate((prev) => addDaysToDateStr(prev, direction));
      return;
    }
    if (viewMode === "month") {
      const [y, m] = selectedDate.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1 + direction, 1, 12, 0, 0));
      setSelectedDate(formatUtcNoonToDateStr(next));
      return;
    }
    setSelectedDate((prev) => addDaysToDateStr(prev, direction * 7));
  }

  const selectedDayBookings = bookingsByDate.get(selectedDate) ?? [];
  const selectedDayOverrides = overridesByDate.get(selectedDate) ?? [];

  function renderBookingChip(booking: CalendarBookingItem, compact = false) {
    const startLabel = formatUtcTimeInZone(
      new Date(booking.startTimeIso),
      providerTimezone
    );
    return (
      <button
        key={booking.id}
        type="button"
        onClick={() => setActiveBooking(booking)}
        className={`w-full rounded-[8px] border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
          booking.status === "PENDING"
            ? "border-warning-border bg-warning-soft/70 text-heading hover:bg-warning-soft"
            : booking.status === "COMPLETED"
              ? "border-border bg-surface-elevated text-muted hover:text-heading"
              : "border-primary-border bg-primary-soft/70 text-heading hover:bg-primary-soft"
        }`}
      >
        <p className="truncate text-xs font-semibold">
          {startLabel} &middot; {booking.clientName}
        </p>
        {!compact ? (
          <p className="truncate text-[11px] text-muted">
            {booking.serviceTitle}
          </p>
        ) : null}
      </button>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-muted">
            {getMonthHeading(selectedDate)} &middot; {providerTimezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBlockModalOpen(true)}
          >
            <CalendarOff className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Block Time</span>
          </Button>

          <NewBookingModal
            providerId={providerId}
            providerTimezone={providerTimezone}
            services={services}
            enabledDaysOfWeek={enabledDaysOfWeek}
            defaultDate={selectedDate}
            buttonLabel="New Booking"
          />
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label="Previous period"
              onClick={() => stepDate(-1)}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedDate(todayDateStr)}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label="Next period"
              onClick={() => stepDate(1)}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="ml-2 text-sm font-semibold text-heading">
              {formatYYYYMMDDToDDMMYYYY(selectedDate)}
            </span>
          </div>

          <div
            role="group"
            aria-label="Calendar view mode"
            className="hidden md:inline-grid md:grid-cols-4 md:gap-1 md:rounded-[10px] md:border md:border-border md:bg-surface-elevated md:p-1"
          >
            {(["day", "week", "month", "agenda"] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-[8px] px-3 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    active
                      ? "bg-surface text-primary shadow-xs"
                      : "text-muted hover:text-heading"
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Mobile always uses readable Agenda view (< 768px) */}
      <div className={viewMode === "agenda" ? "block" : "block md:hidden"}>
        <div className="space-y-4">
          {agendaDays.map(({ dateStr, dayBookings, dayOverrides }) => (
            <Card key={dateStr}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-heading">
                      {getWeekdayShort(dateStr)},{" "}
                      {formatYYYYMMDDToDDMMYYYY(dateStr)}
                    </span>
                    {dateStr === todayDateStr ? (
                      <Badge variant="teal">Today</Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted">
                    {dayBookings.length}{" "}
                    {dayBookings.length === 1 ? "booking" : "bookings"}
                  </span>
                </div>

                {dayOverrides.map((ov) => (
                  <div
                    key={ov.id}
                    className="rounded-[8px] border border-warning-border bg-warning-soft px-3 py-2 text-xs font-medium text-warning"
                  >
                    {ov.isClosed
                      ? "Closed All Day"
                      : `Blocked ${formatTime24To12(ov.startTime ?? "")} – ${formatTime24To12(ov.endTime ?? "")}`}
                    {ov.reason ? ` · ${ov.reason}` : ""}
                  </div>
                ))}

                {dayBookings.length === 0 ? (
                  <p className="text-xs text-muted">
                    No appointments scheduled.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {dayBookings.map((booking) => renderBookingChip(booking))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Desktop Day View */}
      {viewMode === "day" ? (
        <Card className="hidden md:block">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-semibold text-heading">
                {getWeekdayShort(selectedDate)},{" "}
                {formatYYYYMMDDToDDMMYYYY(selectedDate)}
              </h2>
              <Badge variant="outline">
                {selectedDayBookings.length}{" "}
                {selectedDayBookings.length === 1
                  ? "appointment"
                  : "appointments"}
              </Badge>
            </div>

            {selectedDayOverrides.map((ov) => (
              <div
                key={ov.id}
                className="rounded-[10px] border border-warning-border bg-warning-soft px-4 py-2.5 text-xs font-semibold text-warning"
              >
                {ov.isClosed
                  ? "Closed All Day"
                  : `Blocked Window: ${formatTime24To12(ov.startTime ?? "")} – ${formatTime24To12(ov.endTime ?? "")}`}
                {ov.reason ? ` — ${ov.reason}` : ""}
              </div>
            ))}

            {selectedDayBookings.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                No appointments scheduled for this day.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedDayBookings.map((booking) => {
                  const startLabel = formatUtcTimeInZone(
                    new Date(booking.startTimeIso),
                    providerTimezone
                  );
                  const endLabel = formatUtcTimeInZone(
                    new Date(booking.endTimeIso),
                    providerTimezone
                  );
                  return (
                    <button
                      key={booking.id}
                      type="button"
                      onClick={() => setActiveBooking(booking)}
                      className="flex w-full items-center justify-between rounded-[12px] border border-border bg-surface p-4 text-left transition-colors hover:border-primary/60 hover:bg-primary-soft/20 cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span className="text-sm font-semibold text-heading">
                            {startLabel} &ndash; {endLabel}
                          </span>
                          <Badge
                            variant={
                              STATUS_BADGE_VARIANT[booking.status] ?? "default"
                            }
                          >
                            {booking.status.replace("_", "-")}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-heading">
                          {booking.clientName} &middot; {booking.serviceTitle}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-primary">
                        Open Details &rarr;
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Desktop Week View */}
      {viewMode === "week" ? (
        <div className="hidden md:grid md:grid-cols-7 md:gap-2.5">
          {weekDays.map((dateStr) => {
            const dayBookings = bookingsByDate.get(dateStr) ?? [];
            const dayOverrides = overridesByDate.get(dateStr) ?? [];
            const isToday = dateStr === todayDateStr;
            const isSelected = dateStr === selectedDate;
            const dayNumber = dateStr.split("-")[2];

            return (
              <Card
                key={dateStr}
                className={`flex min-h-[260px] flex-col ${
                  isSelected ? "ring-2 ring-primary/40" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className="flex items-center justify-between border-b border-border px-3 py-2.5 text-left hover:bg-surface-elevated/40 cursor-pointer"
                >
                  <span className="text-xs font-semibold uppercase text-muted">
                    {getWeekdayShort(dateStr)}
                  </span>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      isToday
                        ? "bg-primary text-primary-foreground"
                        : "text-heading"
                    }`}
                  >
                    {dayNumber}
                  </span>
                </button>

                <CardContent className="flex flex-1 flex-col gap-2 p-2.5">
                  {dayOverrides.map((ov) => (
                    <div
                      key={ov.id}
                      className="rounded-[6px] border border-warning-border bg-warning-soft px-2 py-1 text-[11px] font-semibold text-warning"
                    >
                      {ov.isClosed
                        ? ov.reason || "Closed"
                        : `Blocked ${ov.startTime}–${ov.endTime}`}
                    </div>
                  ))}

                  {dayBookings.length === 0 && dayOverrides.length === 0 ? (
                    <p className="mt-4 text-center text-[11px] text-muted/70">
                      Open
                    </p>
                  ) : (
                    dayBookings.map((booking) =>
                      renderBookingChip(booking, true)
                    )
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Desktop Month View */}
      {viewMode === "month" ? (
        <Card className="hidden md:block">
          <CardContent className="p-4">
            <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase tracking-wider text-muted">
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
              <div>Sun</div>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {monthGridDays.map(({ dateStr, inMonth }) => {
                const dayBookings = bookingsByDate.get(dateStr) ?? [];
                const dayOverrides = overridesByDate.get(dateStr) ?? [];
                const isToday = dateStr === todayDateStr;
                const dayNum = Number(dateStr.split("-")[2]);

                return (
                  <div
                    key={dateStr}
                    className={`min-h-[112px] rounded-[10px] border p-2 transition-colors ${
                      dateStr === selectedDate
                        ? "border-primary bg-primary-soft/15"
                        : "border-border bg-surface"
                    } ${!inMonth ? "opacity-45" : ""}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(dateStr);
                          setViewMode("day");
                        }}
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold cursor-pointer ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : "text-heading hover:bg-surface-elevated"
                        }`}
                      >
                        {dayNum}
                      </button>
                      {dayOverrides.some((o) => o.isClosed) ? (
                        <span className="rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                          Closed
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1">
                      {dayBookings.slice(0, 2).map((booking) => (
                        <button
                          key={booking.id}
                          type="button"
                          onClick={() => setActiveBooking(booking)}
                          className="block w-full truncate rounded bg-primary-soft px-1.5 py-0.5 text-left text-[11px] font-medium text-primary hover:opacity-85 cursor-pointer"
                        >
                          {formatUtcTimeInZone(
                            new Date(booking.startTimeIso),
                            providerTimezone
                          )}{" "}
                          {booking.clientName}
                        </button>
                      ))}
                      {dayBookings.length > 2 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(dateStr);
                            setViewMode("day");
                          }}
                          className="text-[11px] font-semibold text-muted hover:text-heading cursor-pointer"
                        >
                          +{dayBookings.length - 2} more
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {activeBooking ? (
        <BookingDetailModal
          booking={activeBooking}
          providerId={providerId}
          providerTimezone={providerTimezone}
          nowMs={nowMs}
          isOpen
          onClose={() => setActiveBooking(null)}
        />
      ) : null}

      {blockModalOpen ? (
        <BlockTimeModal
          defaultDate={selectedDate}
          todayDateStr={todayDateStr}
          onClose={() => setBlockModalOpen(false)}
        />
      ) : null}
    </div>
  );
}

function BlockTimeModal({
  defaultDate,
  todayDateStr,
  onClose,
}: {
  defaultDate: string;
  todayDateStr: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createScheduleOverrideAction,
    INITIAL_OVERRIDE_STATE
  );
  const [mode, setMode] = useState<"CLOSED" | "PARTIAL">("PARTIAL");

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close block time dialog"
        onClick={onClose}
        className="fixed inset-0 bg-heading/45 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Block date or time window"
        className="relative z-10 w-full max-w-md rounded-[16px] border border-border bg-surface p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-semibold text-heading">
            Block Date or Time Window
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-muted hover:bg-surface-elevated hover:text-heading cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form action={formAction} className="mt-4 space-y-4" noValidate>
          <input
            type="hidden"
            name="isClosed"
            value={mode === "CLOSED" ? "true" : "false"}
          />

          {state.message ? (
            <div
              role={state.success ? "status" : "alert"}
              className={`rounded-[10px] border px-3.5 py-2.5 text-xs font-medium ${
                state.success
                  ? "border-success-border bg-success-soft text-success"
                  : "border-danger-border bg-danger-soft text-danger"
              }`}
            >
              {state.message}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("PARTIAL")}
              className={`min-h-[40px] rounded-[10px] border px-3 text-xs font-semibold cursor-pointer ${
                mode === "PARTIAL"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface text-heading"
              }`}
            >
              Time Range
            </button>
            <button
              type="button"
              onClick={() => setMode("CLOSED")}
              className={`min-h-[40px] rounded-[10px] border px-3 text-xs font-semibold cursor-pointer ${
                mode === "CLOSED"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface text-heading"
              }`}
            >
              Full Day Closed
            </button>
          </div>

          <Input
            id="cal-override-date"
            name="date"
            type="date"
            label="Date"
            min={todayDateStr}
            defaultValue={defaultDate}
            required
            error={state.fieldErrors?.date}
          />

          {mode === "PARTIAL" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cal-override-start"
                  className="mb-1.5 block text-xs font-medium text-heading"
                >
                  From
                </label>
                <select
                  id="cal-override-start"
                  name="startTime"
                  defaultValue="12:00"
                  className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {formatTime24To12(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="cal-override-end"
                  className="mb-1.5 block text-xs font-medium text-heading"
                >
                  To
                </label>
                <select
                  id="cal-override-end"
                  name="endTime"
                  defaultValue="14:00"
                  className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {formatTime24To12(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          <Input
            id="cal-override-reason"
            name="reason"
            type="text"
            label="Reason"
            optional
            maxLength={160}
            placeholder="e.g., Team lunch, Out of clinic"
            error={state.fieldErrors?.reason}
          />

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" size="sm" onClick={onClose}>
              Done
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isPending}
            >
              {isPending ? "Saving..." : "Save Block"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
