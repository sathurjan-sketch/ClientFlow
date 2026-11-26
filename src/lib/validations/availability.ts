import { z } from "zod";
import { parseDateString } from "@/lib/slots";

export type DayOfWeekInfo = {
  dayOfWeek: number;
  label: string;
  shortLabel: string;
};

export const DAYS_OF_WEEK: readonly DayOfWeekInfo[] = [
  { dayOfWeek: 1, label: "Monday", shortLabel: "Mon" },
  { dayOfWeek: 2, label: "Tuesday", shortLabel: "Tue" },
  { dayOfWeek: 3, label: "Wednesday", shortLabel: "Wed" },
  { dayOfWeek: 4, label: "Thursday", shortLabel: "Thu" },
  { dayOfWeek: 5, label: "Friday", shortLabel: "Fri" },
  { dayOfWeek: 6, label: "Saturday", shortLabel: "Sat" },
  { dayOfWeek: 0, label: "Sunday", shortLabel: "Sun" },
] as const;

const TIME_24H_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * Converts an "HH:mm" 24-hour string into total minutes since midnight.
 */
export function timeToMinutes(hhmm: string): number {
  const [hoursStr, minutesStr] = hhmm.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  return hours * 60 + minutes;
}

/**
 * Formats an "HH:mm" 24-hour string into 12-hour AM/PM display format (e.g. "09:00" -> "9:00 AM").
 */
export function formatTime24To12(hhmm: string): string {
  const [hoursStr, minutesStr] = hhmm.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return hhmm;
  }

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

export const availabilityIntervalSchema = z
  .object({
    startTime: z
      .string()
      .regex(TIME_24H_REGEX, "Start time must be in HH:mm format."),
    endTime: z
      .string()
      .regex(TIME_24H_REGEX, "End time must be in HH:mm format."),
  })
  .refine(
    (interval) => timeToMinutes(interval.endTime) > timeToMinutes(interval.startTime),
    {
      message: "End time must be after start time.",
      path: ["endTime"],
    }
  );

export const dayAvailabilitySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isEnabled: z.boolean(),
    intervals: z.array(availabilityIntervalSchema).max(6, "At most 6 time blocks per day."),
  })
  .superRefine((day, ctx) => {
    if (!day.isEnabled) {
      return;
    }

    if (day.intervals.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["intervals"],
        message: "Enabled days require at least one working interval.",
      });
      return;
    }

    const sorted = [...day.intervals].sort(
      (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
    );
    for (let i = 1; i < sorted.length; i += 1) {
      const prevEnd = timeToMinutes(sorted[i - 1].endTime);
      const currentStart = timeToMinutes(sorted[i].startTime);
      if (currentStart < prevEnd) {
        ctx.addIssue({
          code: "custom",
          path: ["intervals"],
          message: "Time intervals on the same day cannot overlap.",
        });
        break;
      }
    }
  });

export const weeklyAvailabilitySchema = z
  .array(dayAvailabilitySchema)
  .length(7, "Schedule must include all 7 days of the week.")
  .refine(
    (days) => {
      const seen = new Set(days.map((d) => d.dayOfWeek));
      return (
        seen.size === 7 &&
        [0, 1, 2, 3, 4, 5, 6].every((dayNum) => seen.has(dayNum))
      );
    },
    "Each day of the week (0-6) must appear exactly once."
  );

export const scheduleOverrideSchema = z
  .object({
    date: z
      .string()
      .trim()
      .refine((val) => Boolean(parseDateString(val)), "Please select a valid date."),
    isClosed: z.boolean(),
    startTime: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    endTime: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    reason: z
      .string()
      .trim()
      .max(160, "Reason must be at most 160 characters.")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .superRefine((data, ctx) => {
    if (data.isClosed) {
      return;
    }
    if (!data.startTime || !TIME_24H_REGEX.test(data.startTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Start time is required for a partial block.",
      });
    }
    if (!data.endTime || !TIME_24H_REGEX.test(data.endTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time is required for a partial block.",
      });
    }
    if (
      data.startTime &&
      data.endTime &&
      TIME_24H_REGEX.test(data.startTime) &&
      TIME_24H_REGEX.test(data.endTime) &&
      timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

export type DayAvailabilityInput = z.infer<typeof dayAvailabilitySchema>;

export type AvailabilityActionState = {
  success: boolean;
  message?: string;
  warning?: string;
  dayErrors?: Partial<Record<number, string>>;
};

export type ScheduleOverrideActionState = {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<
    Record<"date" | "startTime" | "endTime" | "reason", string>
  >;
};
