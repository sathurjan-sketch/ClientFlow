"use client";

import { useActionState, useState } from "react";
import { saveWeeklyAvailabilityAction } from "@/actions/availability";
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
    <form action={formAction} className="space-y-6" noValidate>
      {state.message ? (
        <div
          role={state.success ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            state.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {state.message}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Set your recurring weekly hours for client bookings.
        </p>
        <button
          type="button"
          onClick={handleCopyMonday}
          disabled={!canCopyMonday}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Copy Monday to Tue&ndash;Fri
        </button>
      </div>

      <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {rows.map((row) => {
          const dayError = state.dayErrors?.[row.dayOfWeek];
          return (
            <div key={row.dayOfWeek} className="px-4 py-4 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 sm:w-40">
                  <input
                    type="hidden"
                    name={`day_${row.dayOfWeek}_enabled`}
                    value={row.isEnabled ? "true" : "false"}
                  />
                  <input
                    id={`day-${row.dayOfWeek}-enabled`}
                    type="checkbox"
                    checked={row.isEnabled}
                    onChange={(e) =>
                      updateRow(row.dayOfWeek, { isEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <label
                    htmlFor={`day-${row.dayOfWeek}-enabled`}
                    className="cursor-pointer text-sm font-medium text-zinc-900 dark:text-zinc-100"
                  >
                    {row.label}
                  </label>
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
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 shadow-xs focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
                    >
                      {TIME_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {formatTime24To12(option)}
                        </option>
                      ))}
                    </select>
                    <span className="text-sm text-zinc-400">to</span>
                    <select
                      aria-label={`${row.label} end time`}
                      name={`day_${row.dayOfWeek}_end`}
                      value={row.endTime}
                      onChange={(e) =>
                        updateRow(row.dayOfWeek, { endTime: e.target.value })
                      }
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 shadow-xs focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
                    >
                      {TIME_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {formatTime24To12(option)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="text-sm text-zinc-400 dark:text-zinc-500">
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
                <p
                  role="alert"
                  className="mt-2 text-xs font-medium text-red-600 dark:text-red-400"
                >
                  {dayError}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isPending ? "Saving..." : "Save Schedule"}
        </button>
      </div>
    </form>
  );
}
