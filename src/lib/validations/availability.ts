import { z } from "zod";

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

export const dayAvailabilitySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isEnabled: z.boolean(),
    startTime: z
      .string()
      .regex(TIME_24H_REGEX, "Start time must be in HH:mm format."),
    endTime: z
      .string()
      .regex(TIME_24H_REGEX, "End time must be in HH:mm format."),
  })
  .refine(
    (day) =>
      !day.isEnabled ||
      timeToMinutes(day.endTime) > timeToMinutes(day.startTime),
    {
      message: "End time must be after start time.",
      path: ["endTime"],
    }
  );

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

export type DayAvailabilityInput = z.infer<typeof dayAvailabilitySchema>;

export type AvailabilityActionState = {
  success: boolean;
  message?: string;
  dayErrors?: Partial<Record<number, string>>;
};
