"use client";

import { useActionState, useState, useTransition } from "react";
import {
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
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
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
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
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
  slotDurationsSummary?: string;
  cancellationNoticeHours?: number;
  timezone?: string;
};

type ScheduleTab = "weekly" | "overrides" | "holidays";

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
  slotDurationsSummary = "Configured per service",
  cancellationNoticeHours = 24,
  timezone = "Asia/Colombo",
}: ScheduleFormProps) {
  const [activeTab, setActiveTab] = useState<ScheduleTab>("weekly");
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
  const enabledDaysCount = rows.filter((row) => row.isEnabled).length;

  const upcomingHolidays = getUpcomingSriLankaHolidays(todayDateStr, 12);
  const closedOverrideByDate = new Map(
    initialOverrides
      .filter((o) => o.isClosed)
      .map((o) => [o.date, o.id] as const)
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
        if (
          row.intervals.length === 1 &&
          first &&
          first.endTime > "12:30" &&
          first.startTime < "12:30"
        ) {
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

  const tabItems = [
    { key: "weekly", label: "Weekly hours" },
    {
      key: "overrides",
      label: "Date overrides",
      count: initialOverrides.length,
    },
    {
      key: "holidays",
      label: "Holidays",
      count: upcomingHolidays.length,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 divide-x divide-border rounded-[12px] border border-border bg-surface shadow-[var(--shadow-card)] sm:grid-cols-4">
        <div className="p-3.5">
          <p className="text-[11.5px] font-medium text-muted">Working days</p>
          <p className="mt-1 text-sm font-semibold text-heading tabular-nums">
            {enabledDaysCount} of 7 days
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11.5px] font-medium text-muted">Slot durations</p>
          <p className="mt-1 truncate text-sm font-semibold text-heading tabular-nums">
            {slotDurationsSummary}
          </p>
        </div>
        <div className="border-t border-border p-3.5 sm:border-t-0">
          <p className="text-[11.5px] font-medium text-muted">
            Cancellation notice
          </p>
          <p className="mt-1 text-sm font-semibold text-heading tabular-nums">
            {cancellationNoticeHours}{" "}
            {cancellationNoticeHours === 1 ? "hour" : "hours"}
          </p>
        </div>
        <div className="border-t border-border p-3.5 sm:border-t-0">
          <p className="text-[11.5px] font-medium text-muted">Timezone</p>
          <p className="mt-1 truncate text-sm font-semibold text-heading">
            {timezone}
          </p>
        </div>
      </div>

      <Tabs
        items={tabItems}
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as ScheduleTab)}
        variant="underline"
        ariaLabel="Availability sections"
      />

      {activeTab === "weekly" ? (
        <form action={weeklyFormAction} className="space-y-5" noValidate>
          <input
            type="hidden"
            name="weeklySchedule"
            value={serializedWeeklySchedule}
          />

          {weeklyState.message ? (
            <Alert variant={weeklyState.success ? "success" : "danger"}>
              {weeklyState.message}
            </Alert>
          ) : null}

          {weeklyState.warning ? (
            <Alert variant="warning">{weeklyState.warning}</Alert>
          ) : null}

          {allDaysDisabled ? (
            <Alert variant="warning" title="All 7 days are closed">
              Set at least one working day to start accepting bookings.
            </Alert>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              Toggle working days and add split intervals for lunch or prayer
              breaks.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopyMonday}
              disabled={!canCopyMonday}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Mon to Tue&ndash;Fri</span>
            </Button>
          </div>

          <Card>
            <CardContent className="divide-y divide-border p-0">
              {rows.map((row) => {
                const dayError = weeklyState.dayErrors?.[row.dayOfWeek];
                return (
                  <div key={row.dayOfWeek} className="px-4 py-4 sm:px-6">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="lg:w-44 lg:shrink-0">
                        <Switch
                          id={`day-${row.dayOfWeek}-enabled`}
                          checked={row.isEnabled}
                          onCheckedChange={() => toggleDay(row.dayOfWeek)}
                          label={row.label}
                          aria-label={`Toggle ${row.label} availability`}
                        />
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
                                className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-1.5 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                              >
                                {TIME_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {formatTime24To12(option)}
                                  </option>
                                ))}
                              </select>

                              <span className="text-xs font-medium text-muted">
                                &ndash;
                              </span>

                              <select
                                aria-label={`${row.label} interval ${index + 1} end time`}
                                value={interval.endTime}
                                onChange={(e) =>
                                  updateInterval(row.dayOfWeek, index, {
                                    endTime: e.target.value,
                                  })
                                }
                                className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-1.5 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-danger-border/50 bg-danger-soft text-danger transition-colors hover:bg-danger/15 cursor-pointer"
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
                              className="inline-flex min-h-[34px] w-fit items-center gap-1 rounded-[8px] px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>+ interval</span>
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex min-h-[40px] items-center text-sm text-muted">
                          Closed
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
              {isWeeklyPending ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      ) : null}

      {activeTab === "overrides" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Add Date Override or Blocked Time</CardTitle>
              <CardDescription>
                Close a full date or block a partial hour window without editing
                your weekly template.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {overrideState.message ? (
                <Alert variant={overrideState.success ? "success" : "danger"}>
                  {overrideState.message}
                </Alert>
              ) : null}

              {overrideFeedback ? (
                <Alert variant={overrideFeedback.success ? "success" : "danger"}>
                  {overrideFeedback.message}
                </Alert>
              ) : null}

              <form action={overrideFormAction} className="space-y-4" noValidate>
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
                    className={`min-h-[38px] rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      overrideMode === "CLOSED"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface text-heading hover:bg-surface-elevated"
                    }`}
                  >
                    Full Day Closed
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverrideMode("PARTIAL")}
                    aria-pressed={overrideMode === "PARTIAL"}
                    className={`min-h-[38px] rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      overrideMode === "PARTIAL"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface text-heading hover:bg-surface-elevated"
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
                    placeholder="e.g., Personal leave, Clinic meeting"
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
                        className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        {TIME_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {formatTime24To12(option)}
                          </option>
                        ))}
                      </select>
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
                        className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        {TIME_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {formatTime24To12(option)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isOverridePending}
                  >
                    <CalendarOff className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isOverridePending ? "Blocking..." : "Add Date Override"}
                    </span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {initialOverrides.length === 0 ? (
            <EmptyState
              icon={<CalendarOff className="h-5 w-5" aria-hidden="true" />}
              title="No upcoming date overrides"
              description="Add a full-day closure or blocked hour window above whenever you need time off."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-border">
                {initialOverrides.map((override) => (
                  <div
                    key={override.id}
                    className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-heading">
                          {formatDisplayDateDDMMYYYY(override.date)}
                        </span>
                        <Badge
                          variant={override.isClosed ? "danger" : "warning"}
                        >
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
                      variant="danger-soft"
                      size="sm"
                      disabled={deletingId === override.id}
                      onClick={() => handleDeleteOverride(override.id)}
                      className="w-fit"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {deletingId === override.id ? "Removing..." : "Remove"}
                      </span>
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {activeTab === "holidays" ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Sri Lankan Poya &amp; Public Holidays</CardTitle>
              <CardDescription>
                Opt in to close your calendar on upcoming national and Poya
                holidays with one click.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isPresetPending}
              onClick={() => handleApplyHolidays()}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Add Upcoming Holidays</span>
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            {overrideFeedback ? (
              <Alert variant={overrideFeedback.success ? "success" : "danger"}>
                {overrideFeedback.message}
              </Alert>
            ) : null}

            <div className="divide-y divide-border rounded-[10px] border border-border">
              {upcomingHolidays.map((holiday) => {
                const existingOverrideId = closedOverrideByDate.get(holiday.date);
                const isBlocked = Boolean(existingOverrideId);

                return (
                  <div
                    key={holiday.date}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-heading">
                          {holiday.name}
                        </p>
                        {isBlocked ? (
                          <Badge variant="success">
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Closed on schedule</span>
                          </Badge>
                        ) : (
                          <Badge variant="outline">Open unless added</Badge>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted">
                        {formatDisplayDateDDMMYYYY(holiday.date)}
                      </p>
                    </div>

                    {isBlocked && existingOverrideId ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={deletingId === existingOverrideId}
                        onClick={() => handleDeleteOverride(existingOverrideId)}
                        className="w-fit"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {deletingId === existingOverrideId
                            ? "Removing..."
                            : "Remove"}
                        </span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isPresetPending}
                        onClick={() => handleApplyHolidays([holiday.date])}
                        className="w-fit"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add holiday</span>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
