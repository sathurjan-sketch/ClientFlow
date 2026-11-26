"use client";

import { useActionState, useState, useTransition } from "react";
import {
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Copy,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  applySriLankaHolidayPresetAction,
  createScheduleOverrideAction,
  deleteScheduleOverrideAction,
  saveWeeklyAvailabilityAction,
} from "@/actions/availability";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { getUpcomingSriLankaHolidays } from "@/lib/sri-lanka-holidays";
import {
  type AvailabilityActionState,
  DAYS_OF_WEEK,
  formatTime24To12,
  type ScheduleOverrideActionState,
} from "@/lib/validations/availability";

export type InitialAvailabilityItem = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type ScheduleOverrideItem = {
  id: string;
  date: string;
  isClosed: boolean;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
};

type ScheduleInterval = {
  startTime: string;
  endTime: string;
};

type ScheduleRow = {
  dayOfWeek: number;
  label: string;
  shortLabel: string;
  isEnabled: boolean;
  intervals: ScheduleInterval[];
};

type ScheduleFormProps = {
  initialAvailabilities: InitialAvailabilityItem[];
  initialOverrides: ScheduleOverrideItem[];
  todayDateStr: string;
};

const TIME_OPTIONS: readonly string[] = Array.from(
  { length: 24 * 4 },
  (_, index) => {
    const hours = Math.floor(index / 4);
    const minutes = (index % 4) * 15;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }
);

const INITIAL_WEEKLY_STATE: AvailabilityActionState = {
  success: false,
};

const INITIAL_OVERRIDE_STATE: ScheduleOverrideActionState = {
  success: false,
};

function formatDisplayDateDDMMYYYY(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function buildInitialRows(
  initialAvailabilities: InitialAvailabilityItem[]
): ScheduleRow[] {
  const grouped = new Map<number, ScheduleInterval[]>();
  for (const item of initialAvailabilities) {
    const list = grouped.get(item.dayOfWeek) ?? [];
    list.push({ startTime: item.startTime, endTime: item.endTime });
    grouped.set(item.dayOfWeek, list);
  }

  return DAYS_OF_WEEK.map((day) => {
    const existing = grouped.get(day.dayOfWeek) ?? [];
    return {
      dayOfWeek: day.dayOfWeek,
      label: day.label,
      shortLabel: day.shortLabel,
      isEnabled: existing.length > 0,
      intervals:
        existing.length > 0
          ? existing
          : [{ startTime: "09:00", endTime: "17:00" }],
    };
  });
}

export function ScheduleForm({
  initialAvailabilities,
  initialOverrides,
  todayDateStr,
}: ScheduleFormProps) {
  const [weeklyState, weeklyFormAction, isWeeklyPending] = useActionState(
    saveWeeklyAvailabilityAction,
    INITIAL_WEEKLY_STATE
  );
  const [overrideState, overrideFormAction, isOverridePending] = useActionState(
    createScheduleOverrideAction,
    INITIAL_OVERRIDE_STATE
  );

  const [rows, setRows] = useState<ScheduleRow[]>(() =>
    buildInitialRows(initialAvailabilities)
  );
  const [overrideMode, setOverrideMode] = useState<"CLOSED" | "PARTIAL">(
    "CLOSED"
  );
  const [overrideFeedback, setOverrideFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPresetPending, startPresetTransition] = useTransition();
  const [, startDeleteTransition] = useTransition();

  const mondayRow = rows.find((row) => row.dayOfWeek === 1);
  const canCopyMonday = Boolean(mondayRow?.isEnabled);
  const allDaysDisabled = rows.every((row) => !row.isEnabled);

  const upcomingHolidays = getUpcomingSriLankaHolidays(todayDateStr, 10);
  const closedDatesSet = new Set(
    initialOverrides.filter((o) => o.isClosed).map((o) => o.date)
  );

  function toggleDay(dayOfWeek: number) {
    setRows((prev) =>
      prev.map((row) =>
        row.dayOfWeek === dayOfWeek
          ? {
              ...row,
              isEnabled: !row.isEnabled,
              intervals:
                row.intervals.length > 0
                  ? row.intervals
                  : [{ startTime: "09:00", endTime: "17:00" }],
            }
          : row
      )
    );
  }

  function updateInterval(
    dayOfWeek: number,
    index: number,
    patch: Partial<ScheduleInterval>
  ) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.dayOfWeek !== dayOfWeek) return row;
        return {
          ...row,
          intervals: row.intervals.map((iv, idx) =>
            idx === index ? { ...iv, ...patch } : iv
          ),
        };
      })
    );
  }

  function addBreakInterval(dayOfWeek: number) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.dayOfWeek !== dayOfWeek || row.intervals.length >= 6) {
          return row;
        }
        const first = row.intervals[0];
        if (row.intervals.length === 1 && first && first.endTime > "12:30" && first.startTime < "12:30") {
          return {
            ...row,
            intervals: [
              { startTime: first.startTime, endTime: "12:30" },
              { startTime: "13:30", endTime: first.endTime },
            ],
          };
        }
        return {
          ...row,
          intervals: [
            ...row.intervals,
            { startTime: "14:00", endTime: "17:00" },
          ],
        };
      })
    );
  }

  function removeInterval(dayOfWeek: number, index: number) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.dayOfWeek !== dayOfWeek || row.intervals.length <= 1) {
          return row;
        }
        return {
          ...row,
          intervals: row.intervals.filter((_, idx) => idx !== index),
        };
      })
    );
  }

  function handleCopyMonday() {
    if (!mondayRow || !mondayRow.isEnabled) {
      return;
    }

    setRows((prev) =>
      prev.map((row) =>
        row.dayOfWeek >= 2 && row.dayOfWeek <= 5
          ? {
              ...row,
              isEnabled: true,
              intervals: mondayRow.intervals.map((iv) => ({ ...iv })),
            }
          : row
      )
    );
  }

  function handleApplyHolidays(dates?: string[]) {
    setOverrideFeedback(null);
    startPresetTransition(async () => {
      const result = await applySriLankaHolidayPresetAction(
        dates ? { dates } : undefined
      );
      setOverrideFeedback({
        success: result.success,
        message: result.message,
      });
    });
  }

  function handleDeleteOverride(overrideId: string) {
    setOverrideFeedback(null);
    setDeletingId(overrideId);
    startDeleteTransition(async () => {
      const result = await deleteScheduleOverrideAction(overrideId);
      setDeletingId(null);
      if (!result.success) {
        setOverrideFeedback({ success: false, message: result.message });
      }
    });
  }

  const serializedWeeklySchedule = JSON.stringify(
    rows.map((row) => ({
      dayOfWeek: row.dayOfWeek,
      isEnabled: row.isEnabled,
      intervals: row.intervals,
    }))
  );

  return (
    <div className="space-y-8">
      <form action={weeklyFormAction} className="space-y-5" noValidate>
        <input
          type="hidden"
          name="weeklySchedule"
          value={serializedWeeklySchedule}
        />

        {weeklyState.message ? (
          <div
            role={weeklyState.success ? "status" : "alert"}
            className={`flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium ${
              weeklyState.success
                ? "border-success-border bg-success-soft text-success"
                : "border-danger-border bg-danger-soft text-danger"
            }`}
          >
            {weeklyState.success ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{weeklyState.message}</span>
          </div>
        ) : null}

        {weeklyState.warning ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{weeklyState.warning}</span>
          </div>
        ) : null}

        {allDaysDisabled ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[12px] border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">All 7 days are marked unavailable</p>
              <p className="mt-0.5 text-xs opacity-90">
                Clients cannot book appointments until at least one day of the
                week is turned on.
              </p>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            Configure weekly working hours and split shifts for breaks (e.g.,
            lunch).
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyMonday}
            disabled={!canCopyMonday}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Monday to Tue&ndash;Fri</span>
          </Button>
        </div>

        <Card>
          <CardContent className="divide-y divide-border p-0">
            {rows.map((row) => {
              const dayError = weeklyState.dayErrors?.[row.dayOfWeek];
              return (
                <div key={row.dayOfWeek} className="px-4 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-center justify-between gap-3 lg:w-44 lg:shrink-0">
                      <button
                        id={`day-${row.dayOfWeek}-enabled`}
                        type="button"
                        role="switch"
                        aria-checked={row.isEnabled}
                        aria-label={`Toggle ${row.label} availability`}
                        onClick={() => toggleDay(row.dayOfWeek)}
                        className="inline-flex min-h-[44px] items-center gap-3 cursor-pointer focus-visible:outline-none"
                      >
                        <span
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
                            row.isEnabled
                              ? "bg-primary"
                              : "bg-surface-elevated ring-1 ring-border"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                              row.isEnabled ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </span>
                        <span className="text-sm font-semibold text-heading">
                          {row.label}
                        </span>
                      </button>
                    </div>

                    {row.isEnabled ? (
                      <div className="flex flex-1 flex-col gap-2.5 lg:items-end">
                        {row.intervals.map((interval, index) => (
                          <div
                            key={`${row.dayOfWeek}-${index}`}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <select
                              aria-label={`${row.label} interval ${index + 1} start time`}
                              value={interval.startTime}
                              onChange={(e) =>
                                updateInterval(row.dayOfWeek, index, {
                                  startTime: e.target.value,
                                })
                              }
                              className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            >
                              {TIME_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {formatTime24To12(option)}
                                </option>
                              ))}
                            </select>

                            <span className="text-xs font-medium uppercase tracking-wider text-muted">
                              to
                            </span>

                            <select
                              aria-label={`${row.label} interval ${index + 1} end time`}
                              value={interval.endTime}
                              onChange={(e) =>
                                updateInterval(row.dayOfWeek, index, {
                                  endTime: e.target.value,
                                })
                              }
                              className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            >
                              {TIME_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {formatTime24To12(option)}
                                </option>
                              ))}
                            </select>

                            {row.intervals.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  removeInterval(row.dayOfWeek, index)
                                }
                                aria-label={`Remove interval ${index + 1} for ${row.label}`}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-border bg-surface text-danger transition-colors hover:bg-danger-soft cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        ))}

                        {row.intervals.length < 6 ? (
                          <button
                            type="button"
                            onClick={() => addBreakInterval(row.dayOfWeek)}
                            className="inline-flex min-h-[36px] w-fit items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Add break / split hours</span>
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex min-h-[44px] items-center text-sm font-medium text-muted">
                        Unavailable
                      </div>
                    )}
                  </div>

                  {dayError ? (
                    <p
                      role="alert"
                      className="mt-2 text-xs font-medium text-danger"
                    >
                      {dayError}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end">
          <Button type="submit" variant="primary" isLoading={isWeeklyPending}>
            {isWeeklyPending ? "Saving..." : "Save Weekly Hours"}
          </Button>
        </div>
      </form>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Date Overrides &amp; Blocked Time</CardTitle>
              <CardDescription>
                Block specific holidays, full days off, or partial time ranges
                without changing your weekly template.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isPresetPending}
              onClick={() => handleApplyHolidays()}
            >
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Add Upcoming Sri Lanka Holidays</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {overrideState.message ? (
            <div
              role={overrideState.success ? "status" : "alert"}
              className={`rounded-[10px] border px-4 py-3 text-sm font-medium ${
                overrideState.success
                  ? "border-success-border bg-success-soft text-success"
                  : "border-danger-border bg-danger-soft text-danger"
              }`}
            >
              {overrideState.message}
            </div>
          ) : null}

          {overrideFeedback ? (
            <div
              role={overrideFeedback.success ? "status" : "alert"}
              className={`rounded-[10px] border px-4 py-3 text-sm font-medium ${
                overrideFeedback.success
                  ? "border-success-border bg-success-soft text-success"
                  : "border-danger-border bg-danger-soft text-danger"
              }`}
            >
              {overrideFeedback.message}
            </div>
          ) : null}

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Sri Lankan Poya &amp; Public Holiday Quick Add
            </p>
            <div className="flex flex-wrap gap-2">
              {upcomingHolidays.map((holiday) => {
                const alreadyAdded = closedDatesSet.has(holiday.date);
                return (
                  <button
                    key={holiday.date}
                    type="button"
                    disabled={alreadyAdded || isPresetPending}
                    onClick={() => handleApplyHolidays([holiday.date])}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      alreadyAdded
                        ? "border-success-border bg-success-soft text-success cursor-default"
                        : "border-border bg-surface-elevated text-heading hover:border-primary/50 hover:text-primary cursor-pointer"
                    }`}
                  >
                    <span>
                      {holiday.name} ({formatDisplayDateDDMMYYYY(holiday.date)})
                    </span>
                    {alreadyAdded ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <form
            action={overrideFormAction}
            className="space-y-4 rounded-[12px] border border-border bg-surface-elevated/40 p-4"
            noValidate
          >
            <input
              type="hidden"
              name="isClosed"
              value={overrideMode === "CLOSED" ? "true" : "false"}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOverrideMode("CLOSED")}
                aria-pressed={overrideMode === "CLOSED"}
                className={`min-h-[40px] rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  overrideMode === "CLOSED"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-heading"
                }`}
              >
                Full Day Closed
              </button>
              <button
                type="button"
                onClick={() => setOverrideMode("PARTIAL")}
                aria-pressed={overrideMode === "PARTIAL"}
                className={`min-h-[40px] rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  overrideMode === "PARTIAL"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-heading"
                }`}
              >
                Partial Blocked Window
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="override-date"
                name="date"
                type="date"
                label="Date"
                min={todayDateStr}
                defaultValue={todayDateStr}
                required
                error={overrideState.fieldErrors?.date}
              />

              <Input
                id="override-reason"
                name="reason"
                type="text"
                label="Reason"
                optional
                maxLength={160}
                placeholder="e.g., Personal leave, Poya Day, Clinic meeting"
                error={overrideState.fieldErrors?.reason}
              />
            </div>

            {overrideMode === "PARTIAL" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="override-start"
                    className="mb-1.5 block text-sm font-medium text-heading"
                  >
                    Block Start Time
                  </label>
                  <select
                    id="override-start"
                    name="startTime"
                    defaultValue="12:00"
                    className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {TIME_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatTime24To12(option)}
                      </option>
                    ))}
                  </select>
                  {overrideState.fieldErrors?.startTime ? (
                    <p role="alert" className="mt-1.5 text-sm text-danger">
                      {overrideState.fieldErrors.startTime}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="override-end"
                    className="mb-1.5 block text-sm font-medium text-heading"
                  >
                    Block End Time
                  </label>
                  <select
                    id="override-end"
                    name="endTime"
                    defaultValue="14:00"
                    className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {TIME_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatTime24To12(option)}
                      </option>
                    ))}
                  </select>
                  {overrideState.fieldErrors?.endTime ? (
                    <p role="alert" className="mt-1.5 text-sm text-danger">
                      {overrideState.fieldErrors.endTime}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={isOverridePending}>
                <CalendarOff className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isOverridePending ? "Blocking..." : "Add Date Override"}
                </span>
              </Button>
            </div>
          </form>

          {initialOverrides.length === 0 ? (
            <p className="text-center text-sm text-muted py-4">
              No date overrides configured yet.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-[12px] border border-border bg-surface">
              {initialOverrides.map((override) => (
                <li
                  key={override.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-heading">
                        {formatDisplayDateDDMMYYYY(override.date)}
                      </span>
                      <Badge variant={override.isClosed ? "danger" : "warning"}>
                        {override.isClosed
                          ? "Full Day Closed"
                          : `${formatTime24To12(override.startTime ?? "")} – ${formatTime24To12(override.endTime ?? "")}`}
                      </Badge>
                    </div>
                    {override.reason ? (
                      <p className="text-xs text-muted">{override.reason}</p>
                    ) : null}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deletingId === override.id}
                    onClick={() => handleDeleteOverride(override.id)}
                    className="w-fit text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {deletingId === override.id ? "Removing..." : "Remove"}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
