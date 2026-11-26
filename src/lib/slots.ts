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

export type AvailabilityInterval = {
  startTime: string;
  endTime: string;
};

export type ScheduleOverrideWindow = {
  isClosed: boolean;
  startTime: string | null;
  endTime: string | null;
};

export type ExistingBookingWindow = {
  startTime: Date;
  endTime: Date;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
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
 * Formats a UTC Date as "YYYY-MM-DD" in the target timezone.
 */
export function formatDateYYYYMMDDInZone(date: Date, timeZone: string): string {
  const safeTimeZone = resolveSafeTimeZone(timeZone);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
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
 * Generates available non-overlapping future booking slots supporting multiple daily intervals,
 * schedule overrides (closures or blocked time ranges), buffer minutes, minimum notice, and booking horizon.
 */
export function generateAvailableSlots(params: {
  dateStr: string;
  durationInMinutes: number;
  providerTimezone: string;
  availability?: AvailabilityInterval | null;
  availabilities?: AvailabilityInterval[];
  overrides?: ScheduleOverrideWindow[];
  existingBookings: ExistingBookingWindow[];
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  minNoticeMinutes?: number;
  maxHorizonDays?: number;
  now?: Date;
  stepMinutes?: number;
}): TimeSlot[] {
  const {
    dateStr,
    durationInMinutes,
    providerTimezone,
    availability,
    availabilities,
    overrides = [],
    existingBookings,
    bufferBeforeMinutes = 0,
    bufferAfterMinutes = 0,
    minNoticeMinutes = 0,
    maxHorizonDays,
    now,
    stepMinutes,
  } = params;

  const parsedDate = parseDateString(dateStr);
  if (!parsedDate || durationInMinutes <= 0) {
    return [];
  }

  const intervals: AvailabilityInterval[] = availabilities
    ? availabilities
    : availability
      ? [availability]
      : [];

  if (intervals.length === 0) {
    return [];
  }

  // Full-day closure overrides any regular availability on that date
  if (overrides.some((override) => override.isClosed)) {
    return [];
  }

  const nowDate = now ?? new Date();
  const safeTimeZone = resolveSafeTimeZone(providerTimezone);

  if (typeof maxHorizonDays === "number" && maxHorizonDays >= 0) {
    const todayStr = formatDateYYYYMMDDInZone(nowDate, safeTimeZone);
    const parsedToday = parseDateString(todayStr);
    if (parsedToday) {
      const requestedDayUtc = Date.UTC(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day
      );
      const todayUtc = Date.UTC(
        parsedToday.year,
        parsedToday.month - 1,
        parsedToday.day
      );
      const diffDays = Math.round((requestedDayUtc - todayUtc) / 86_400_000);
      if (diffDays < 0 || diffDays > maxHorizonDays) {
        return [];
      }
    }
  }

  const blockedWindows = overrides
    .filter(
      (override): override is { isClosed: false; startTime: string; endTime: string } =>
        !override.isClosed &&
        typeof override.startTime === "string" &&
        typeof override.endTime === "string"
    )
    .map((override) => ({
      startMs: zonedWallTimeToUtc(
        dateStr,
        override.startTime,
        safeTimeZone
      ).getTime(),
      endMs: zonedWallTimeToUtc(
        dateStr,
        override.endTime,
        safeTimeZone
      ).getTime(),
    }))
    .filter(
      (window) =>
        !Number.isNaN(window.startMs) &&
        !Number.isNaN(window.endMs) &&
        window.endMs > window.startMs
    );

  const safeBufferBeforeMs = Math.max(0, bufferBeforeMinutes) * 60_000;
  const safeBufferAfterMs = Math.max(0, bufferAfterMinutes) * 60_000;
  const safeMinNoticeMs = Math.max(0, minNoticeMinutes) * 60_000;
  const minAllowedStartMs =
    safeMinNoticeMs > 0
      ? nowDate.getTime() + safeMinNoticeMs
      : nowDate.getTime() + 1;

  const effectiveStepMinutes =
    stepMinutes && stepMinutes > 0
      ? stepMinutes
      : durationInMinutes < 30
        ? 15
        : 30;

  const durationMs = durationInMinutes * 60_000;
  const stepMs = effectiveStepMinutes * 60_000;

  const bookingBusyWindows = existingBookings.map((booking) => {
    const startMs = booking.startTime.getTime();
    const endMs = booking.endTime.getTime();
    const bBeforeMs = Math.max(0, booking.bufferBeforeMinutes ?? 0) * 60_000;
    const bAfterMs = Math.max(0, booking.bufferAfterMinutes ?? 0) * 60_000;
    return {
      startMs,
      endMs,
      busyStartMs: startMs - bBeforeMs,
      busyEndMs: endMs + bAfterMs,
    };
  });

  const sortedIntervals = [...intervals].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  const seenStartIso = new Set<string>();
  const slots: TimeSlot[] = [];

  for (const interval of sortedIntervals) {
    const windowStartUtc = zonedWallTimeToUtc(
      dateStr,
      interval.startTime,
      safeTimeZone
    );
    const windowEndUtc = zonedWallTimeToUtc(
      dateStr,
      interval.endTime,
      safeTimeZone
    );

    if (
      Number.isNaN(windowStartUtc.getTime()) ||
      Number.isNaN(windowEndUtc.getTime()) ||
      windowEndUtc.getTime() <= windowStartUtc.getTime()
    ) {
      continue;
    }

    for (
      let slotStartMs = windowStartUtc.getTime();
      slotStartMs + durationMs <= windowEndUtc.getTime();
      slotStartMs += stepMs
    ) {
      if (slotStartMs < minAllowedStartMs) {
        continue;
      }

      const slotEndMs = slotStartMs + durationMs;

      const hitsBlockedOverride = blockedWindows.some(
        (blocked) =>
          slotStartMs < blocked.endMs && slotEndMs > blocked.startMs
      );
      if (hitsBlockedOverride) {
        continue;
      }

      const candidateBusyStartMs = slotStartMs - safeBufferBeforeMs;
      const candidateBusyEndMs = slotEndMs + safeBufferAfterMs;

      const hasBookingConflict = bookingBusyWindows.some(
        (booking) =>
          (candidateBusyStartMs < booking.endMs &&
            candidateBusyEndMs > booking.startMs) ||
          (slotStartMs < booking.busyEndMs && slotEndMs > booking.busyStartMs)
      );
      if (hasBookingConflict) {
        continue;
      }

      const slotStart = new Date(slotStartMs);
      const startTimeIso = slotStart.toISOString();
      if (seenStartIso.has(startTimeIso)) {
        continue;
      }
      seenStartIso.add(startTimeIso);

      const slotEnd = new Date(slotEndMs);
      slots.push({
        startTimeIso,
        endTimeIso: slotEnd.toISOString(),
        providerTimeLabel: formatUtcTimeInZone(slotStart, safeTimeZone),
      });
    }
  }

  return slots.sort((a, b) => a.startTimeIso.localeCompare(b.startTimeIso));
}
