"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Clock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import type { TimeSlot } from "@/lib/slots";

const MAX_SLOT_CACHE_ENTRIES = 100;
const slotCache = new Map<string, TimeSlot[]>();

function buildSlotCacheKey(params: {
  providerId: string;
  serviceId: string;
  dateStr: string;
  manageToken?: string;
}): string {
  return `${params.providerId}:${params.serviceId}:${params.manageToken ?? ""}:${params.dateStr}`;
}

function writeSlotCache(key: string, value: TimeSlot[]) {
  if (slotCache.size >= MAX_SLOT_CACHE_ENTRIES && !slotCache.has(key)) {
    const oldestKey = slotCache.keys().next().value;
    if (oldestKey !== undefined) {
      slotCache.delete(oldestKey);
    }
  }
  slotCache.set(key, value);
}

export function invalidateSlotCache(serviceId?: string) {
  if (!serviceId) {
    slotCache.clear();
    return;
  }

  const serviceSegment = `:${serviceId}:`;
  for (const key of slotCache.keys()) {
    if (key.includes(serviceSegment)) {
      slotCache.delete(key);
    }
  }
}

type SlotPickerProps = {
  providerId: string;
  serviceId: string;
  providerTimezone: string;
  manageToken?: string;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  selectedSlotIso: string;
  onSelectSlot: (slot: TimeSlot | null) => void;
  enabledDaysOfWeek?: number[];
  maxDays?: number;
  refreshKey?: number;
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

function buildCalendarDays(
  providerTimezone: string,
  maxDays: number,
  enabledDaysOfWeek?: number[]
): CalendarDay[] {
  const todayStr = getTodayDateStringInZone(providerTimezone);
  const [yearStr, monthStr, dayStr] = todayStr.split("-");
  const baseYear = Number(yearStr);
  const baseMonth = Number(monthStr);
  const baseDay = Number(dayStr);

  const enabledSet =
    enabledDaysOfWeek && enabledDaysOfWeek.length > 0
      ? new Set(enabledDaysOfWeek)
      : null;

  const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  const monthFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  });

  const safeCount = Math.min(Math.max(1, maxDays), 30);
  const days: CalendarDay[] = [];
  for (let offset = 0; offset < safeCount; offset += 1) {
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
      isEnabled: enabledSet ? enabledSet.has(dayOfWeek) : true,
    });
  }

  return days;
}

export function formatYYYYMMDDToDDMMYYYY(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function SlotPicker({
  providerId,
  serviceId,
  providerTimezone,
  manageToken,
  selectedDate,
  onSelectDate,
  selectedSlotIso,
  onSelectSlot,
  enabledDaysOfWeek,
  maxDays = 30,
  refreshKey = 0,
}: SlotPickerProps) {
  const todayStr = useMemo(
    () => getTodayDateStringInZone(providerTimezone),
    [providerTimezone]
  );

  const quickDays = useMemo(
    () => buildCalendarDays(providerTimezone, maxDays, enabledDaysOfWeek),
    [providerTimezone, maxDays, enabledDaysOfWeek]
  );

  const initialCacheKey =
    providerId && serviceId && selectedDate
      ? buildSlotCacheKey({
          providerId,
          serviceId,
          dateStr: selectedDate,
          manageToken,
        })
      : "";

  const [slots, setSlots] = useState<TimeSlot[]>(() =>
    initialCacheKey ? slotCache.get(initialCacheKey) ?? [] : []
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(initialCacheKey && !slotCache.has(initialCacheKey))
  );
  const [error, setError] = useState<string | null>(null);
  const [localRefresh, setLocalRefresh] = useState(0);
  const prevRefreshKeyRef = useRef(refreshKey);

  function triggerDateChange(nextDate: string) {
    if (!nextDate || nextDate === selectedDate) {
      return;
    }
    onSelectDate(nextDate);
    onSelectSlot(null);
    setError(null);

    const nextKey =
      providerId && serviceId
        ? buildSlotCacheKey({
            providerId,
            serviceId,
            dateStr: nextDate,
            manageToken,
          })
        : "";
    const cached = nextKey ? slotCache.get(nextKey) : undefined;
    if (cached) {
      setSlots(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
  }

  function handleRetry() {
    invalidateSlotCache(serviceId);
    setError(null);
    setIsLoading(true);
    setLocalRefresh((prev) => prev + 1);
  }

  useEffect(() => {
    if (!providerId || !serviceId || !selectedDate) {
      return;
    }

    if (prevRefreshKeyRef.current !== refreshKey) {
      prevRefreshKeyRef.current = refreshKey;
      invalidateSlotCache(serviceId);
    }

    const cacheKey = buildSlotCacheKey({
      providerId,
      serviceId,
      dateStr: selectedDate,
      manageToken,
    });
    const cached = slotCache.get(cacheKey);
    if (cached) {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      providerId,
      serviceId,
      date: selectedDate,
    });
    if (manageToken) {
      params.set("manageToken", manageToken);
    }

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
        const nextSlots = data.slots ?? [];
        writeSlotCache(cacheKey, nextSlots);
        setError(null);
        setSlots(nextSlots);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSlots([]);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load available slots."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [providerId, serviceId, selectedDate, manageToken, refreshKey, localRefresh]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <label
            htmlFor={`slot-date-${serviceId}`}
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"
          >
            <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Select Date ({providerTimezone})</span>
          </label>
          <input
            id={`slot-date-${serviceId}`}
            type="date"
            min={todayStr}
            value={selectedDate}
            onChange={(e) => triggerDateChange(e.target.value)}
            className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleRetry}
          disabled={!selectedDate || isLoading}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh Slots</span>
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
        {quickDays.slice(0, 18).map((day) => {
          const isSelected = day.dateStr === selectedDate;
          return (
            <button
              key={day.dateStr}
              type="button"
              disabled={!day.isEnabled}
              onClick={() => triggerDateChange(day.dateStr)}
              aria-pressed={isSelected}
              className={`flex min-h-[68px] flex-col items-center justify-center rounded-[12px] border px-2 py-2 text-center transition-all duration-150 ${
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
              <span className="text-[11px] opacity-85">{day.monthLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>
              Available Times for{" "}
              {selectedDate ? formatYYYYMMDDToDDMMYYYY(selectedDate) : "Date"}
            </span>
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
          >
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={handleRetry}>
              Retry
            </Button>
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
            No open slots available on this date. Try another day.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {slots.map((slot) => {
              const isSelected = slot.startTimeIso === selectedSlotIso;
              return (
                <button
                  key={slot.startTimeIso}
                  type="button"
                  onClick={() => onSelectSlot(slot)}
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
      </div>
    </div>
  );
}
