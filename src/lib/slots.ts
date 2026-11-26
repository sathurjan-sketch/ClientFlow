export type TimeSlot = {
  startTimeIso: string;
  endTimeIso: string;
  providerTimeLabel: string;
};

export type ParsedDate = {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
};

const DATE_STR_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_STR_REGEX = /^(\d{2}):(\d{2})$/;

function resolveSafeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

function getTimeZoneOffsetMs(utcDate: Date, safeTimeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(utcDate);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  const hour = values.hour === 24 ? 0 : values.hour;
  const wallAsUtcMs = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    hour,
    values.minute,
    values.second,
    0
  );

  const alignedUtcMs = Math.floor(utcDate.getTime() / 1000) * 1000;
  return wallAsUtcMs - alignedUtcMs;
}

/**
 * Strictly parses a "YYYY-MM-DD" string into calendar parts and dayOfWeek (0=Sun..6=Sat).
 */
export function parseDateString(dateStr: string): ParsedDate | null {
  const match = DATE_STR_REGEX.exec(dateStr);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
    dayOfWeek: utcDate.getUTCDay(),
  };
}

/**
 * Converts a wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in a given IANA timezone
 * into an exact UTC Date using a 2-pass Intl offset calculation.
 */
export function zonedWallTimeToUtc(
  dateStr: string,
  hhmm: string,
  timeZone: string
): Date {
  const parsedDate = parseDateString(dateStr);
  const timeMatch = TIME_STR_REGEX.exec(hhmm);
  if (!parsedDate || !timeMatch) {
    return new Date(NaN);
  }

  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const safeTimeZone = resolveSafeTimeZone(timeZone);

  const targetWallUtcMs = Date.UTC(
    parsedDate.year,
    parsedDate.month - 1,
    parsedDate.day,
    hours,
    minutes,
    0,
    0
  );

  const pass1Offset = getTimeZoneOffsetMs(
    new Date(targetWallUtcMs),
    safeTimeZone
  );
  const guess1 = new Date(targetWallUtcMs - pass1Offset);
  const pass2Offset = getTimeZoneOffsetMs(guess1, safeTimeZone);

  return new Date(targetWallUtcMs - pass2Offset);
}

/**
 * Formats a UTC Date as a 12-hour time label (e.g. "9:00 AM") in the target timezone.
 */
export function formatUtcTimeInZone(date: Date, timeZone: string): string {
  const safeTimeZone = resolveSafeTimeZone(timeZone);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Formats a UTC Date as "DD/MM/YYYY" (e.g. "30/11/2026") in the target timezone.
 */
export function formatDateDDMMYYYY(date: Date, timeZone: string): string {
  const safeTimeZone = resolveSafeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeTimeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);

  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  return `${values.day}/${values.month}/${values.year}`;
}

/**
 * Formats a UTC Date as "Mon, 30/11/2026" in the target timezone.
 */
export function formatDateWithDayDDMMYYYY(
  date: Date,
  timeZone: string
): string {
  const safeTimeZone = resolveSafeTimeZone(timeZone);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone,
    weekday: "short",
  }).format(date);

  return `${weekday}, ${formatDateDDMMYYYY(date, safeTimeZone)}`;
}

/**
 * Generates available non-overlapping future booking slots for a given date and service duration.
 */
export function generateAvailableSlots(params: {
  dateStr: string;
  durationInMinutes: number;
  providerTimezone: string;
  availability: { startTime: string; endTime: string } | null;
  existingBookings: Array<{ startTime: Date; endTime: Date }>;
  now?: Date;
  stepMinutes?: number;
}): TimeSlot[] {
  const {
    dateStr,
    durationInMinutes,
    providerTimezone,
    availability,
    existingBookings,
    now,
    stepMinutes,
  } = params;

  const parsedDate = parseDateString(dateStr);
  if (!parsedDate || durationInMinutes <= 0 || !availability) {
    return [];
  }

  const windowStartUtc = zonedWallTimeToUtc(
    dateStr,
    availability.startTime,
    providerTimezone
  );
  const windowEndUtc = zonedWallTimeToUtc(
    dateStr,
    availability.endTime,
    providerTimezone
  );

  if (
    Number.isNaN(windowStartUtc.getTime()) ||
    Number.isNaN(windowEndUtc.getTime()) ||
    windowEndUtc.getTime() <= windowStartUtc.getTime()
  ) {
    return [];
  }

  const effectiveStepMinutes =
    stepMinutes && stepMinutes > 0
      ? stepMinutes
      : durationInMinutes < 30
        ? 15
        : 30;

  const durationMs = durationInMinutes * 60_000;
  const stepMs = effectiveStepMinutes * 60_000;
  const nowMs = (now ?? new Date()).getTime();

  const slots: TimeSlot[] = [];

  for (
    let slotStartMs = windowStartUtc.getTime();
    slotStartMs + durationMs <= windowEndUtc.getTime();
    slotStartMs += stepMs
  ) {
    if (slotStartMs <= nowMs) {
      continue;
    }

    const slotEndMs = slotStartMs + durationMs;
    const hasConflict = existingBookings.some(
      (booking) =>
        slotStartMs < booking.endTime.getTime() &&
        slotEndMs > booking.startTime.getTime()
    );

    if (hasConflict) {
      continue;
    }

    const slotStart = new Date(slotStartMs);
    const slotEnd = new Date(slotEndMs);

    slots.push({
      startTimeIso: slotStart.toISOString(),
      endTimeIso: slotEnd.toISOString(),
      providerTimeLabel: formatUtcTimeInZone(slotStart, providerTimezone),
    });
  }

  return slots;
}
