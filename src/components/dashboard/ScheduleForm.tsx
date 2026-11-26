"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy } from "lucide-react";
import { saveWeeklyAvailabilityAction } from "@/actions/availability";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import {
  type AvailabilityActionState,
  DAYS_OF_WEEK,
  formatTime24To12,
} from "@/lib/validations/availability";

export type InitialAvailabilityItem = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

type ScheduleRow = {
  dayOfWeek: number;
  label: string;
  shortLabel: string;
  isEnabled: boolean;
  startTime: string;
  endTime: string;
};

type ScheduleFormProps = {
  initialAvailabilities: InitialAvailabilityItem[];
};

const TIME_OPTIONS: readonly string[] = Array.from(
  { length: 24 * 4 },
  (_, index) => {
    const hours = Math.floor(index / 4);
    const minutes = (index % 4) * 15;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }
);

const INITIAL_STATE: AvailabilityActionState = {
  success: false,
};

function buildInitialRows(
  initialAvailabilities: InitialAvailabilityItem[]
): ScheduleRow[] {
  const byDay = new Map(
    initialAvailabilities.map((item) => [item.dayOfWeek, item])
  );

  return DAYS_OF_WEEK.map((day) => {
    const existing = byDay.get(day.dayOfWeek);
    return {
      dayOfWeek: day.dayOfWeek,
      label: day.label,
      shortLabel: day.shortLabel,
      isEnabled: Boolean(existing),
      startTime: existing?.startTime ?? "09:00",
      endTime: existing?.endTime ?? "17:00",
    };
  });
}

export function ScheduleForm({ initialAvailabilities }: ScheduleFormProps) {
  const [state, formAction, isPending] = useActionState(
    saveWeeklyAvailabilityAction,
    INITIAL_STATE
  );
  const [rows, setRows] = useState<ScheduleRow[]>(() =>
    buildInitialRows(initialAvailabilities)
  );

  const mondayRow = rows.find((row) => row.dayOfWeek === 1);
  const canCopyMonday = Boolean(mondayRow?.isEnabled);
  const allDaysDisabled = rows.every((row) => !row.isEnabled);

  function updateRow(dayOfWeek: number, patch: Partial<ScheduleRow>) {
    setRows((prev) =>
      prev.map((row) =>
        row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row
      )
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
              startTime: mondayRow.startTime,
              endTime: mondayRow.endTime,
            }
          : row
      )
    );
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.message ? (
        <div
          role={state.success ? "status" : "alert"}
          className={`flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium ${
            state.success
              ? "border-success-border bg-success-soft text-success"
              : "border-danger-border bg-danger-soft text-danger"
          }`}
        >
          {state.success ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{state.message}</span>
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
              Clients cannot book appointments until at least one day of the week
              is turned on.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Set recurring weekly working hours for incoming client bookings.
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
            const dayError = state.dayErrors?.[row.dayOfWeek];
            return (
              <div key={row.dayOfWeek} className="px-4 py-4 sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5 sm:w-48">
                    <input
                      type="hidden"
                      name={`day_${row.dayOfWeek}_enabled`}
                      value={row.isEnabled ? "true" : "false"}
                    />
                    <button
                      id={`day-${row.dayOfWeek}-enabled`}
                      type="button"
                      role="switch"
                      aria-checked={row.isEnabled}
                      aria-label={`Toggle ${row.label} availability`}
                      onClick={() =>
                        updateRow(row.dayOfWeek, { isEnabled: !row.isEnabled })
                      }
                      className="inline-flex min-h-[44px] items-center gap-3 cursor-pointer focus-visible:outline-none"
                    >
                      <span
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
                          row.isEnabled ? "bg-primary" : "bg-surface-elevated ring-1 ring-border"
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
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <select
                        aria-label={`${row.label} start time`}
                        name={`day_${row.dayOfWeek}_start`}
                        value={row.startTime}
                        onChange={(e) =>
                          updateRow(row.dayOfWeek, { startTime: e.target.value })
                        }
                        className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                        aria-label={`${row.label} end time`}
                        name={`day_${row.dayOfWeek}_end`}
                        value={row.endTime}
                        onChange={(e) =>
                          updateRow(row.dayOfWeek, { endTime: e.target.value })
                        }
                        className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        {TIME_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {formatTime24To12(option)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="min-h-[44px] flex items-center text-sm font-medium text-muted">
                      <input
                        type="hidden"
                        name={`day_${row.dayOfWeek}_start`}
                        value={row.startTime}
                      />
                      <input
                        type="hidden"
                        name={`day_${row.dayOfWeek}_end`}
                        value={row.endTime}
                      />
                      Unavailable
                    </div>
                  )}
                </div>

                {dayError ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-danger">
                    {dayError}
                  </p>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end">
        <Button type="submit" variant="primary" isLoading={isPending}>
          {isPending ? "Saving..." : "Save Schedule"}
        </Button>
      </div>
    </form>
  );
}
