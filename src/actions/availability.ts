"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  formatDateYYYYMMDDInZone,
  parseDateString,
  zonedWallTimeToUtc,
} from "@/lib/slots";
import { SRI_LANKA_HOLIDAY_PRESETS } from "@/lib/sri-lanka-holidays";
import {
  type AvailabilityActionState,
  type ScheduleOverrideActionState,
  scheduleOverrideSchema,
  timeToMinutes,
  weeklyAvailabilitySchema,
} from "@/lib/validations/availability";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getLocalMinutesInZone(date: Date, timeZone: string): number {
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
}

function revalidateSchedulePaths(slug: string | null) {
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/calendar");
  revalidatePath("/dashboard");
  if (slug) {
    revalidatePath(`/${slug}`);
  }
}

export async function saveWeeklyAvailabilityAction(
  _prevState: AvailabilityActionState,
  formData: FormData
): Promise<AvailabilityActionState> {
  const user = await requireCurrentUser();
  const rawJson = getStringField(formData, "weeklySchedule");

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(rawJson);
  } catch {
    return {
      success: false,
      message: "Invalid weekly schedule payload.",
    };
  }

  const parsed = weeklyAvailabilitySchema.safeParse(parsedPayload);

  if (!parsed.success) {
    const dayErrors: Partial<Record<number, string>> = {};
    const daysArray = Array.isArray(parsedPayload) ? parsedPayload : [];
    for (const issue of parsed.error.issues) {
      const index = issue.path[0];
      if (typeof index === "number") {
        const candidate = daysArray[index] as { dayOfWeek?: unknown } | undefined;
        const day = candidate?.dayOfWeek;
        if (typeof day === "number" && !dayErrors[day]) {
          dayErrors[day] = issue.message;
        }
      }
    }

    return {
      success: false,
      message: "Please fix the highlighted schedule errors.",
      dayErrors,
    };
  }

  const normalizedDays = parsed.data.map((day) => ({
    dayOfWeek: day.dayOfWeek,
    isEnabled: day.isEnabled,
    intervals: day.isEnabled
      ? [...day.intervals].sort(
          (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
        )
      : [],
  }));

  const rowsToInsert = normalizedDays.flatMap((day) =>
    day.isEnabled
      ? day.intervals.map((interval) => ({
          userId: user.id,
          dayOfWeek: day.dayOfWeek,
          startTime: interval.startTime,
          endTime: interval.endTime,
        }))
      : []
  );

  await prisma.$transaction(async (tx) => {
    await tx.availability.deleteMany({
      where: { userId: user.id },
    });

    if (rowsToInsert.length > 0) {
      await tx.availability.createMany({
        data: rowsToInsert,
      });
    }
  });

  // Non-blocking conflict check against existing future active bookings
  const futureBookings = await prisma.booking.findMany({
    where: {
      userId: user.id,
      status: { in: ["CONFIRMED", "PENDING"] },
      startTime: { gte: new Date() },
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
    },
  });

  const intervalsByDay = new Map(
    normalizedDays.map((day) => [day.dayOfWeek, day.intervals])
  );

  let conflictCount = 0;
  for (const booking of futureBookings) {
    const dateStr = formatDateYYYYMMDDInZone(booking.startTime, user.timezone);
    const parsedDate = parseDateString(dateStr);
    if (!parsedDate) {
      continue;
    }

    const dayIntervals = intervalsByDay.get(parsedDate.dayOfWeek) ?? [];
    if (dayIntervals.length === 0) {
      conflictCount += 1;
      continue;
    }

    const bookingStartDateStr = formatDateYYYYMMDDInZone(
      booking.startTime,
      user.timezone
    );
    const bookingEndDateStr = formatDateYYYYMMDDInZone(
      booking.endTime,
      user.timezone
    );

    if (bookingStartDateStr !== bookingEndDateStr) {
      conflictCount += 1;
      continue;
    }

    const startMin = getLocalMinutesInZone(booking.startTime, user.timezone);
    const endMin = getLocalMinutesInZone(booking.endTime, user.timezone);

    const fitsInSomeInterval = dayIntervals.some((interval) => {
      const ivStart = timeToMinutes(interval.startTime);
      const ivEnd = timeToMinutes(interval.endTime);
      return startMin >= ivStart && endMin <= ivEnd;
    });

    if (!fitsInSomeInterval) {
      conflictCount += 1;
    }
  }

  revalidateSchedulePaths(user.slug);

  return {
    success: true,
    message: "Weekly availability saved.",
    warning:
      conflictCount > 0
        ? `Note: ${conflictCount} upcoming ${
            conflictCount === 1 ? "booking falls" : "bookings fall"
          } outside your updated working hours and ${
            conflictCount === 1 ? "was" : "were"
          } preserved.`
        : undefined,
  };
}

export async function createScheduleOverrideAction(
  _prevState: ScheduleOverrideActionState,
  formData: FormData
): Promise<ScheduleOverrideActionState> {
  const user = await requireCurrentUser();

  const rawClosed = getStringField(formData, "isClosed").trim().toLowerCase();
  const isClosed = rawClosed !== "false";

  const parsed = scheduleOverrideSchema.safeParse({
    date: getStringField(formData, "date"),
    isClosed,
    startTime: getStringField(formData, "startTime"),
    endTime: getStringField(formData, "endTime"),
    reason: getStringField(formData, "reason"),
  });

  if (!parsed.success) {
    const fieldErrors: ScheduleOverrideActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        (field === "date" ||
          field === "startTime" ||
          field === "endTime" ||
          field === "reason") &&
        !fieldErrors[field]
      ) {
        fieldErrors[field] = issue.message;
      }
    }

    return {
      success: false,
      message: "Please review the highlighted fields.",
      fieldErrors,
    };
  }

  const { date, startTime, endTime, reason } = parsed.data;

  // Check whether any existing active bookings overlap this block (non-blocking info)
  const dayStartUtc = zonedWallTimeToUtc(
    date,
    isClosed ? "00:00" : (startTime ?? "00:00"),
    user.timezone
  );
  const dayEndUtc = isClosed
    ? new Date(zonedWallTimeToUtc(date, "23:59", user.timezone).getTime() + 60_000)
    : zonedWallTimeToUtc(date, endTime ?? "23:59", user.timezone);

  const overlappingCount = await prisma.booking.count({
    where: {
      userId: user.id,
      status: { in: ["CONFIRMED", "PENDING"] },
      startTime: { lt: dayEndUtc },
      endTime: { gt: dayStartUtc },
    },
  });

  await prisma.scheduleOverride.create({
    data: {
      userId: user.id,
      date,
      isClosed,
      startTime: isClosed ? null : startTime,
      endTime: isClosed ? null : endTime,
      reason,
    },
  });

  revalidateSchedulePaths(user.slug);

  return {
    success: true,
    message:
      overlappingCount > 0
        ? `Schedule block saved. Note: ${overlappingCount} existing ${
            overlappingCount === 1 ? "booking overlaps" : "bookings overlap"
          } this block and ${overlappingCount === 1 ? "was" : "were"} preserved.`
        : "Schedule block saved.",
  };
}

export async function deleteScheduleOverrideAction(
  overrideId: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();
  const trimmedId = overrideId.trim();
  if (!trimmedId) {
    return { success: false, message: "Override not found." };
  }

  const deleted = await prisma.scheduleOverride.deleteMany({
    where: {
      id: trimmedId,
      userId: user.id,
    },
  });

  if (deleted.count === 0) {
    return { success: false, message: "Override not found." };
  }

  revalidateSchedulePaths(user.slug);

  return { success: true, message: "Schedule override removed." };
}

export async function applySriLankaHolidayPresetAction(params?: {
  dates?: string[];
}): Promise<{ success: boolean; message: string; addedCount: number }> {
  const user = await requireCurrentUser();
  const todayStr = formatDateYYYYMMDDInZone(new Date(), user.timezone);

  const requestedSet =
    params?.dates && params.dates.length > 0 ? new Set(params.dates) : null;

  const targetPresets = SRI_LANKA_HOLIDAY_PRESETS.filter((preset) => {
    if (requestedSet) {
      return requestedSet.has(preset.date);
    }
    return preset.date >= todayStr;
  }).slice(0, 8);

  if (targetPresets.length === 0) {
    return {
      success: false,
      message: "No upcoming holiday presets matched.",
      addedCount: 0,
    };
  }

  const existingClosures = await prisma.scheduleOverride.findMany({
    where: {
      userId: user.id,
      isClosed: true,
      date: { in: targetPresets.map((p) => p.date) },
    },
    select: { date: true },
  });

  const existingDateSet = new Set(existingClosures.map((item) => item.date));
  const missingPresets = targetPresets.filter(
    (preset) => !existingDateSet.has(preset.date)
  );

  if (missingPresets.length === 0) {
    return {
      success: true,
      message: "All selected Sri Lankan holidays are already blocked.",
      addedCount: 0,
    };
  }

  await prisma.scheduleOverride.createMany({
    data: missingPresets.map((preset) => ({
      userId: user.id,
      date: preset.date,
      isClosed: true,
      startTime: null,
      endTime: null,
      reason: preset.name,
    })),
  });

  revalidateSchedulePaths(user.slug);

  return {
    success: true,
    message: `Added ${missingPresets.length} Sri Lankan ${
      missingPresets.length === 1 ? "holiday" : "holidays"
    } to your schedule overrides.`,
    addedCount: missingPresets.length,
  };
}
