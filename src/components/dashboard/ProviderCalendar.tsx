"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { createScheduleOverrideAction } from "@/actions/availability";
import { formatYYYYMMDDToDDMMYYYY } from "@/components/booking/SlotPicker";
import type { DashboardBookingDetail } from "@/components/dashboard/BookingDetailModal";
import {
  NewBookingModal,
  type ManualBookingServiceOption,
} from "@/components/dashboard/NewBookingModal";
import type { ScheduleOverrideItem } from "@/components/dashboard/ScheduleForm";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { formatUtcTimeInZone } from "@/lib/slots";
import {
  formatTime24To12,
  type ScheduleOverrideActionState,
  timeToMinutes,
} from "@/lib/validations/availability";

const BookingDetailModal = dynamic(
  () =>
    import("@/components/dashboard/BookingDetailModal").then(
      (m) => m.BookingDetailModal
    ),
  { ssr: false }
);

export type CalendarAvailabilityInterval = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type CalendarBookingItem = DashboardBookingDetail & {
  dateStr: string;
};

type ProviderCalendarProps = {
  providerId: string;
  providerTimezone: string;
  todayDateStr: string;
  nowMs: number;
  services: ManualBookingServiceOption[];
  filterServices?: Array<{ id: string; title: string }>;
  availabilities: CalendarAvailabilityInterval[];
  enabledDaysOfWeek: number[];
  bookings: CalendarBookingItem[];
  overrides: ScheduleOverrideItem[];
};

type CalendarViewMode = "day" | "week" | "month" | "agenda";
type CalendarStatusFilter =
  | "ALL"
  | "CONFIRMED"
  | "PENDING"
  | "COMPLETED"
  | "CANCELLED";

const PIXELS_PER_HOUR = 56;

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
  const dow = dt.getUTCDay();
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

function getLocalMinutesInZone(date: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const values: Record<string, number> = {};
    for (const part of parts) {
      if (part.type !== "literal") {
        values[part.type] = Number(part.value);
      }
    }
    const hour = values.hour === 24 ? 0 : values.hour;
    return hour * 60 + values.minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

function formatHourAxisLabel(hour24: number): string {
  if (hour24 === 0 || hour24 === 24) return "12 AM";
  if (hour24 === 12) return "12 PM";
  return hour24 < 12 ? `${hour24} AM` : `${hour24 - 12} PM`;
}

type DayStatus = {
  isOpen: boolean;
  isClosedOverride: boolean;
  label: string;
  shortHours: string | null;
  intervals: Array<{ startMin: number; endMin: number }>;
  partialBlocks: Array<{
    id: string;
    startMin: number;
    endMin: number;
    reason: string | null;
  }>;
};

export function ProviderCalendar({
  providerId,
  providerTimezone,
  todayDateStr,
  nowMs,
  services,
  filterServices,
  availabilities,
  enabledDaysOfWeek,
  bookings,
  overrides,
}: ProviderCalendarProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>("week");
  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [serviceFilter, setServiceFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<CalendarStatusFilter>("ALL");
  const [activeBooking, setActiveBooking] =
    useState<CalendarBookingItem | null>(null);
  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const serviceOptions = useMemo(() => {
    if (filterServices && filterServices.length > 0) {
      return filterServices;
    }
    return services.map((svc) => ({ id: svc.id, title: svc.title }));
  }, [filterServices, services]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      if (serviceFilter !== "ALL" && booking.serviceId !== serviceFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && booking.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [bookings, serviceFilter, statusFilter]);

  const availabilitiesByDay = useMemo(() => {
    const map = new Map<number, CalendarAvailabilityInterval[]>();
    for (const item of availabilities) {
      const list = map.get(item.dayOfWeek) ?? [];
      list.push(item);
      map.set(item.dayOfWeek, list);
    }
    return map;
  }, [availabilities]);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, CalendarBookingItem[]>();
    for (const booking of filteredBookings) {
      const list = map.get(booking.dateStr) ?? [];
      list.push(booking);
      map.set(booking.dateStr, list);
    }
    return map;
  }, [filteredBookings]);

  const overridesByDate = useMemo(() => {
    const map = new Map<string, ScheduleOverrideItem[]>();
    for (const ov of overrides) {
      const list = map.get(ov.date) ?? [];
      list.push(ov);
      map.set(ov.date, list);
    }
    return map;
  }, [overrides]);

  function getDayStatus(dateStr: string): DayStatus {
    const dow = parseDateStrToUtcNoon(dateStr).getUTCDay();
    const rawIntervals = availabilitiesByDay.get(dow) ?? [];
    const dayOverrides = overridesByDate.get(dateStr) ?? [];
    const closedOverride = dayOverrides.find((ov) => ov.isClosed);

    const partialBlocks = dayOverrides
      .filter((ov) => !ov.isClosed && ov.startTime && ov.endTime)
      .map((ov) => ({
        id: ov.id,
        startMin: timeToMinutes(ov.startTime!),
        endMin: timeToMinutes(ov.endTime!),
        reason: ov.reason,
      }))
      .filter((b) => b.endMin > b.startMin);

    if (closedOverride) {
      const reasonText = closedOverride.reason?.trim() || "";
      const isHoliday = reasonText.toLowerCase().includes("holiday") ||
        reasonText.toLowerCase().includes("poya");
      return {
        isOpen: false,
        isClosedOverride: true,
        label: reasonText || (isHoliday ? "Holiday" : "Closed"),
        shortHours: null,
        intervals: [],
        partialBlocks: [],
      };
    }

    if (rawIntervals.length === 0) {
      return {
        isOpen: false,
        isClosedOverride: false,
        label: "Closed",
        shortHours: null,
        intervals: [],
        partialBlocks,
      };
    }

    const sortedIntervals = [...rawIntervals]
      .map((iv) => ({
        startTime: iv.startTime,
        endTime: iv.endTime,
        startMin: timeToMinutes(iv.startTime),
        endMin: timeToMinutes(iv.endTime),
      }))
      .filter((iv) => iv.endMin > iv.startMin)
      .sort((a, b) => a.startMin - b.startMin);

    const summary = sortedIntervals
      .map(
        (iv) =>
          `${formatTime24To12(iv.startTime)} – ${formatTime24To12(iv.endTime)}`
      )
      .join(", ");

    return {
      isOpen: sortedIntervals.length > 0,
      isClosedOverride: false,
      label: summary || "Closed",
      shortHours: summary || null,
      intervals: sortedIntervals.map(({ startMin, endMin }) => ({
        startMin,
        endMin,
      })),
      partialBlocks,
    };
  }

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(selectedDate);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(monday, i));
  }, [selectedDate]);

  const monthGridDays = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const firstOfMonthStr = `${y}-${String(m).padStart(2, "0")}-01`;
    const gridStart = getMondayOfWeek(firstOfMonthStr);
    return Array.from({ length: 42 }, (_, i) => {
      const dateStr = addDaysToDateStr(gridStart, i);
      return {
        dateStr,
        inMonth: Number(dateStr.split("-")[1]) === m,
      };
    });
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

  const gridBounds = useMemo(() => {
    let minHour = 8;
    let maxHour = 20;

    const relevantDays = viewMode === "day" ? [selectedDate] : weekDays;
    for (const iv of availabilities) {
      const sH = Math.floor(timeToMinutes(iv.startTime) / 60);
      const eH = Math.ceil(timeToMinutes(iv.endTime) / 60);
      minHour = Math.min(minHour, sH);
      maxHour = Math.max(maxHour, eH);
    }
    for (const dateStr of relevantDays) {
      for (const b of bookingsByDate.get(dateStr) ?? []) {
        const sMin = getLocalMinutesInZone(
          new Date(b.startTimeIso),
          providerTimezone
        );
        const eMin = Math.max(
          sMin + 30,
          getLocalMinutesInZone(new Date(b.endTimeIso), providerTimezone)
        );
        minHour = Math.min(minHour, Math.floor(sMin / 60));
        maxHour = Math.max(maxHour, Math.ceil(eMin / 60));
      }
    }

    minHour = Math.max(0, minHour);
    maxHour = Math.min(24, Math.max(minHour + 4, maxHour));
    const hours = Array.from(
      { length: maxHour - minHour },
      (_, idx) => minHour + idx
    );
    return { minHour, maxHour, hours };
  }, [availabilities, bookingsByDate, providerTimezone, selectedDate, viewMode, weekDays]);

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

  function renderBookingChip(booking: CalendarBookingItem) {
    const startLabel = formatUtcTimeInZone(
      new Date(booking.startTimeIso),
      providerTimezone
    );
    const chipStyles =
      booking.status === "CONFIRMED"
        ? "border-success-border border-l-success bg-success-soft text-heading hover:opacity-90"
        : booking.status === "PENDING"
          ? "border-warning-border border-l-warning bg-warning-soft text-heading hover:opacity-90"
          : booking.status === "CANCELLED"
            ? "border-danger-border border-l-danger bg-danger-soft text-heading opacity-85 hover:opacity-100"
            : "border-primary-border border-l-primary bg-primary-soft text-heading hover:opacity-90";

    return (
      <button
        key={booking.id}
        type="button"
        onClick={() => setActiveBooking(booking)}
        className={`w-full rounded-[8px] border border-l-[3px] px-3 py-2 text-left transition-colors duration-150 cursor-pointer ${chipStyles}`}
      >
        <p
          className={`truncate text-xs font-semibold tabular-nums ${
            booking.status === "CANCELLED" ? "line-through" : ""
          }`}
        >
          {startLabel} &middot; {booking.clientName}
        </p>
        <p className="truncate text-[11px] text-muted">{booking.serviceTitle}</p>
      </button>
    );
  }

  function renderHourlyColumns(columns: string[]) {
    const gridStartMin = gridBounds.minHour * 60;
    const gridEndMin = gridBounds.maxHour * 60;
    const totalHeightPx = gridBounds.hours.length * PIXELS_PER_HOUR;

    return (
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Column Headers */}
            <div
              className="grid border-b border-border bg-surface-elevated/50"
              style={{
                gridTemplateColumns: `68px repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="border-r border-border px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
                Time
              </div>
              {columns.map((dateStr) => {
                const status = getDayStatus(dateStr);
                const isToday = dateStr === todayDateStr;
                const isSelected = dateStr === selectedDate;
                const dayNum = Number(dateStr.split("-")[2]);

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    className={`flex flex-col items-start gap-0.5 border-r border-border px-3 py-2.5 text-left transition-colors last:border-r-0 cursor-pointer ${
                      isToday
                        ? "bg-primary-soft/60"
                        : isSelected
                          ? "bg-surface-elevated"
                          : "hover:bg-surface-elevated/70"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        {getWeekdayShort(dateStr)}
                      </span>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : "text-heading"
                        }`}
                      >
                        {dayNum}
                      </span>
                    </div>
                    <p
                      className={`w-full truncate text-[11px] font-medium ${
                        status.isClosedOverride
                          ? "text-danger"
                          : !status.isOpen
                            ? "text-muted"
                            : "text-primary"
                      }`}
                      title={status.label}
                    >
                      {status.isOpen ? status.label : status.label}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Hourly Body */}
            <div
              className="grid"
              style={{
                gridTemplateColumns: `68px repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              {/* Time axis */}
              <div
                className="relative border-r border-border bg-surface-elevated/30"
                style={{ height: `${totalHeightPx}px` }}
              >
                {gridBounds.hours.map((hour, index) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 border-t border-border/60 pr-2 pt-1 text-right text-[11px] font-medium text-muted tabular-nums first:border-t-0"
                    style={{
                      top: `${index * PIXELS_PER_HOUR}px`,
                      height: `${PIXELS_PER_HOUR}px`,
                    }}
                  >
                    {formatHourAxisLabel(hour)}
                  </div>
                ))}
              </div>

              {/* Day Columns */}
              {columns.map((dateStr) => {
                const status = getDayStatus(dateStr);
                const dayBookings = bookingsByDate.get(dateStr) ?? [];

                // Compute shaded closed/break intervals within [gridStartMin, gridEndMin]
                const closedBands: Array<{
                  startMin: number;
                  endMin: number;
                  kind: "off" | "blocked";
                  label?: string;
                }> = [];

                if (!status.isOpen) {
                  closedBands.push({
                    startMin: gridStartMin,
                    endMin: gridEndMin,
                    kind: status.isClosedOverride ? "blocked" : "off",
                    label: status.isClosedOverride ? status.label : undefined,
                  });
                } else {
                  let cursor = gridStartMin;
                  for (const iv of status.intervals) {
                    const clampedStart = Math.max(gridStartMin, iv.startMin);
                    const clampedEnd = Math.min(gridEndMin, iv.endMin);
                    if (clampedStart > cursor) {
                      closedBands.push({
                        startMin: cursor,
                        endMin: clampedStart,
                        kind: "off",
                      });
                    }
                    cursor = Math.max(cursor, clampedEnd);
                  }
                  if (cursor < gridEndMin) {
                    closedBands.push({
                      startMin: cursor,
                      endMin: gridEndMin,
                      kind: "off",
                    });
                  }
                  for (const blk of status.partialBlocks) {
                    const bStart = Math.max(gridStartMin, blk.startMin);
                    const bEnd = Math.min(gridEndMin, blk.endMin);
                    if (bEnd > bStart) {
                      closedBands.push({
                        startMin: bStart,
                        endMin: bEnd,
                        kind: "blocked",
                        label: blk.reason || "Blocked",
                      });
                    }
                  }
                }

                return (
                  <div
                    key={dateStr}
                    className="relative border-r border-border bg-surface last:border-r-0"
                    style={{ height: `${totalHeightPx}px` }}
                  >
                    {/* Hour horizontal grid lines */}
                    {gridBounds.hours.map((hour, index) => (
                      <div
                        key={hour}
                        className="pointer-events-none absolute inset-x-0 border-t border-border/50 first:border-t-0"
                        style={{
                          top: `${index * PIXELS_PER_HOUR}px`,
                          height: `${PIXELS_PER_HOUR}px`,
                        }}
                      />
                    ))}

                    {/* Non-working / closed / blocked bands */}
                    {closedBands.map((band, idx) => {
                      const topPx =
                        ((band.startMin - gridStartMin) / 60) * PIXELS_PER_HOUR;
                      const heightPx = Math.max(
                        12,
                        ((band.endMin - band.startMin) / 60) * PIXELS_PER_HOUR
                      );
                      return (
                        <div
                          key={`${dateStr}-band-${idx}`}
                          className={`pointer-events-none absolute inset-x-0 px-2 py-1 ${
                            band.kind === "blocked"
                              ? "border-y border-warning-border/60 bg-warning-soft/50 text-[10px] font-semibold text-warning"
                              : "bg-surface-elevated/70"
                          }`}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                          }}
                        >
                          {band.label ? (
                            <span className="truncate block">{band.label}</span>
                          ) : null}
                        </div>
                      );
                    })}

                    {/* Positioned Booking Blocks */}
                    {(() => {
                      const positioned = dayBookings.map((booking) => {
                        const sMin = getLocalMinutesInZone(
                          new Date(booking.startTimeIso),
                          providerTimezone
                        );
                        const eMin = getLocalMinutesInZone(
                          new Date(booking.endTimeIso),
                          providerTimezone
                        );
                        const durationMin = Math.max(
                          25,
                          eMin > sMin ? eMin - sMin : booking.durationInMinutes
                        );
                        return {
                          booking,
                          sMin,
                          eMin: sMin + durationMin,
                          durationMin,
                        };
                      });

                      return positioned.map((entry) => {
                        const { booking, sMin, eMin, durationMin } = entry;
                        const overlapping = positioned.filter(
                          (other) => other.sMin < eMin && other.eMin > sMin
                        );
                        const laneCount = Math.max(1, overlapping.length);
                        const laneIndex = Math.max(
                          0,
                          overlapping.findIndex(
                            (other) => other.booking.id === booking.id
                          )
                        );
                        const topPx =
                          ((Math.max(gridStartMin, sMin) - gridStartMin) / 60) *
                          PIXELS_PER_HOUR;
                        const heightPx = Math.max(
                          34,
                          (durationMin / 60) * PIXELS_PER_HOUR - 2
                        );
                        const startLabel = formatUtcTimeInZone(
                          new Date(booking.startTimeIso),
                          providerTimezone
                        );

                        const colorClasses =
                          booking.status === "CONFIRMED"
                            ? "border-success-border border-l-success bg-success-soft text-heading"
                            : booking.status === "PENDING"
                              ? "border-warning-border border-l-warning bg-warning-soft text-heading"
                              : booking.status === "CANCELLED"
                                ? "border-danger-border border-l-danger bg-danger-soft text-heading opacity-85"
                                : "border-primary-border border-l-primary bg-primary-soft text-heading";

                        const widthPercent = 100 / laneCount;
                        const leftPercent = laneIndex * widthPercent;

                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => setActiveBooking(booking)}
                            style={{
                              top: `${topPx + 1}px`,
                              height: `${heightPx}px`,
                              left: `calc(${leftPercent}% + 3px)`,
                              width: `calc(${widthPercent}% - 6px)`,
                            }}
                            className={`absolute z-10 flex flex-col justify-start overflow-hidden rounded-[6px] border border-l-[3px] px-2 py-1 text-left shadow-[var(--shadow-card)] transition-opacity duration-150 hover:opacity-90 cursor-pointer ${colorClasses}`}
                          >
                            <p
                              className={`truncate text-[11px] font-semibold leading-tight tabular-nums ${
                                booking.status === "CANCELLED"
                                  ? "line-through"
                                  : ""
                              }`}
                            >
                              {startLabel} &middot; {booking.clientName}
                            </p>
                            {heightPx >= 46 ? (
                              <p className="truncate text-[10px] text-muted leading-tight">
                                {booking.serviceTitle}
                              </p>
                            ) : null}
                          </button>
                        );
                      });
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-muted">
            {getMonthHeading(selectedDate)} &middot; {providerTimezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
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
            buttonLabel="New booking"
          />
        </div>
      </div>

      {availabilities.length === 0 ? (
        <Alert
          variant="warning"
          title="Weekly working hours are not set"
          action={
            <Link
              href="/dashboard/schedule"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Configure Availability
            </Link>
          }
        >
          Every day on your calendar is currently marked Closed. Add at least
          one working interval in Availability to accept online bookings.
        </Alert>
      ) : null}

      <div className="space-y-3 rounded-[12px] border border-border bg-surface p-3.5 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous period"
              onClick={() => stepDate(-1)}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedDate(todayDateStr)}
            >
              Today
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next period"
              onClick={() => stepDate(1)}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="ml-1 text-sm font-semibold text-heading tabular-nums">
              {formatYYYYMMDDToDDMMYYYY(selectedDate)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              aria-label="Filter calendar by service"
              className="min-h-[36px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-heading shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:border-white/15 dark:bg-white/[0.04]"
            >
              <option value="ALL">All services</option>
              {serviceOptions.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as CalendarStatusFilter)
              }
              aria-label="Filter calendar by status"
              className="min-h-[36px] rounded-[8px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-heading shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:border-white/15 dark:bg-white/[0.04]"
            >
              <option value="ALL">All statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <div
              role="group"
              aria-label="Calendar view mode"
              className="hidden md:inline-grid md:grid-cols-4 md:gap-1 md:rounded-[8px] md:border md:border-border md:bg-surface-elevated md:p-1"
            >
              {(["day", "week", "month", "agenda"] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    aria-pressed={active}
                    className={`min-h-[30px] rounded-[6px] px-2.5 text-xs font-semibold capitalize transition-colors duration-150 cursor-pointer ${
                      active
                        ? "bg-primary-soft text-primary-soft-foreground"
                        : "text-muted hover:text-heading"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px] text-muted">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              <span>Confirmed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
              <span>Pending</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>Completed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
              <span>Cancelled</span>
            </span>
          </div>
          <span className="tabular-nums">
            {filteredBookings.length}{" "}
            {filteredBookings.length === 1 ? "booking" : "bookings"} in range
          </span>
        </div>
      </div>

      {/* Mobile (< 768px) always uses clean Agenda view */}
      <div className={viewMode === "agenda" ? "block" : "block md:hidden"}>
        <div className="space-y-3">
          {agendaDays.map(({ dateStr, dayBookings, dayOverrides }) => {
            const status = getDayStatus(dateStr);
            return (
              <Card key={dateStr}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-heading">
                        {getWeekdayShort(dateStr)},{" "}
                        {formatYYYYMMDDToDDMMYYYY(dateStr)}
                      </span>
                      {dateStr === todayDateStr ? (
                        <Badge variant="primary">Today</Badge>
                      ) : null}
                      <Badge
                        variant={
                          status.isClosedOverride
                            ? "danger"
                            : status.isOpen
                              ? "outline"
                              : "default"
                        }
                      >
                        {status.isOpen ? status.label : status.label}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted tabular-nums">
                      {dayBookings.length}{" "}
                      {dayBookings.length === 1 ? "booking" : "bookings"}
                    </span>
                  </div>

                  {dayOverrides
                    .filter((ov) => !ov.isClosed)
                    .map((ov) => (
                      <div
                        key={ov.id}
                        className="rounded-[8px] border border-warning-border bg-warning-soft px-3 py-2 text-xs font-medium text-warning"
                      >
                        Blocked {formatTime24To12(ov.startTime ?? "")} –{" "}
                        {formatTime24To12(ov.endTime ?? "")}
                        {ov.reason ? ` · ${ov.reason}` : ""}
                      </div>
                    ))}

                  {dayBookings.length === 0 ? (
                    <p className="text-xs text-muted">
                      {status.isOpen
                        ? "No appointments scheduled."
                        : "Day closed — no appointments."}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dayBookings.map((booking) => renderBookingChip(booking))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Desktop Day & Week Hourly Time-Grids */}
      {viewMode === "day" ? renderHourlyColumns([selectedDate]) : null}
      {viewMode === "week" ? renderHourlyColumns(weekDays) : null}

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
                const status = getDayStatus(dateStr);
                const isToday = dateStr === todayDateStr;
                const dayNum = Number(dateStr.split("-")[2]);

                return (
                  <div
                    key={dateStr}
                    className={`min-h-[112px] rounded-[10px] border p-2 transition-colors ${
                      dateStr === selectedDate
                        ? "border-primary bg-primary-soft/20"
                        : !status.isOpen
                          ? "border-border bg-surface-elevated/60"
                          : "border-border bg-surface"
                    } ${!inMonth ? "opacity-45" : ""}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(dateStr);
                          setViewMode("day");
                        }}
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums cursor-pointer ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : "text-heading hover:bg-surface-elevated"
                        }`}
                      >
                        {dayNum}
                      </button>

                      {status.isClosedOverride ? (
                        <span className="truncate rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                          {status.label}
                        </span>
                      ) : !status.isOpen ? (
                        <span className="truncate rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-muted">
                          Closed
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1">
                      {dayBookings.slice(0, 2).map((booking) => {
                        const pillClasses =
                          booking.status === "CONFIRMED"
                            ? "bg-success-soft text-success"
                            : booking.status === "PENDING"
                              ? "bg-warning-soft text-warning"
                              : booking.status === "CANCELLED"
                                ? "bg-danger-soft text-danger line-through"
                                : "bg-primary-soft text-primary-soft-foreground";

                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => setActiveBooking(booking)}
                            className={`block w-full truncate rounded-[6px] px-1.5 py-0.5 text-left text-[11px] font-medium tabular-nums hover:opacity-85 cursor-pointer ${pillClasses}`}
                          >
                            {formatUtcTimeInZone(
                              new Date(booking.startTimeIso),
                              providerTimezone
                            )}{" "}
                            {booking.clientName}
                          </button>
                        );
                      })}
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

      <Dialog
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Block Date or Time Window"
        subtitle="Schedule Override"
        maxWidthClass="max-w-md"
      >
        <BlockTimeForm
          defaultDate={selectedDate}
          todayDateStr={todayDateStr}
          onClose={() => setBlockModalOpen(false)}
        />
      </Dialog>
    </div>
  );
}

function BlockTimeForm({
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
    <form action={formAction} className="space-y-4" noValidate>
      <input
        type="hidden"
        name="isClosed"
        value={mode === "CLOSED" ? "true" : "false"}
      />

      {state.message ? (
        <Alert variant={state.success ? "success" : "danger"}>
          {state.message}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode("PARTIAL")}
          className={`min-h-[40px] rounded-[8px] border px-3 text-xs font-semibold cursor-pointer ${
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
          className={`min-h-[40px] rounded-[8px] border px-3 text-xs font-semibold cursor-pointer ${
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
              className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading dark:border-white/15 dark:bg-white/[0.04]"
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
              className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading dark:border-white/15 dark:bg-white/[0.04]"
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
        <Button variant="secondary" size="sm" onClick={onClose}>
          Done
        </Button>
        <Button type="submit" variant="primary" size="sm" isLoading={isPending}>
          {isPending ? "Saving..." : "Save Block"}
        </Button>
      </div>
    </form>
  );
}
