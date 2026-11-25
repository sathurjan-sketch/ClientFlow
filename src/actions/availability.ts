"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  type AvailabilityActionState,
  DAYS_OF_WEEK,
  weeklyAvailabilitySchema,
} from "@/lib/validations/availability";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getBooleanField(formData: FormData, key: string): boolean {
  const entries = formData.getAll(key);
  if (entries.length === 0) {
    return false;
  }

  const last = entries[entries.length - 1];
  if (typeof last !== "string") {
    return false;
  }

  const normalized = last.trim().toLowerCase();
  return normalized === "true" || normalized === "on" || normalized === "1";
}

export async function saveWeeklyAvailabilityAction(
  _prevState: AvailabilityActionState,
  formData: FormData
): Promise<AvailabilityActionState> {
  const user = await requireCurrentUser();

  const rawDays = DAYS_OF_WEEK.map(({ dayOfWeek }) => ({
    dayOfWeek,
    isEnabled: getBooleanField(formData, `day_${dayOfWeek}_enabled`),
    startTime: getStringField(formData, `day_${dayOfWeek}_start`) || "09:00",
    endTime: getStringField(formData, `day_${dayOfWeek}_end`) || "17:00",
  }));

  const parsed = weeklyAvailabilitySchema.safeParse(rawDays);

  if (!parsed.success) {
    const dayErrors: Partial<Record<number, string>> = {};
    for (const issue of parsed.error.issues) {
      const index = issue.path[0];
      if (typeof index === "number") {
        const day = rawDays[index]?.dayOfWeek;
        if (day !== undefined && !dayErrors[day]) {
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

  const enabledDays = parsed.data.filter((d) => d.isEnabled);
  const disabledDayNumbers = parsed.data
    .filter((d) => !d.isEnabled)
    .map((d) => d.dayOfWeek);

  await prisma.$transaction(async (tx) => {
    for (const day of enabledDays) {
      await tx.availability.upsert({
        where: {
          userId_dayOfWeek: {
            userId: user.id,
            dayOfWeek: day.dayOfWeek,
          },
        },
        update: {
          startTime: day.startTime,
          endTime: day.endTime,
        },
        create: {
          userId: user.id,
          dayOfWeek: day.dayOfWeek,
          startTime: day.startTime,
          endTime: day.endTime,
        },
      });
    }

    if (disabledDayNumbers.length > 0) {
      await tx.availability.deleteMany({
        where: {
          userId: user.id,
          dayOfWeek: { in: disabledDayNumbers },
        },
      });
    }
  });

  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard");
  if (user.slug) {
    revalidatePath(`/${user.slug}`);
  }

  return {
    success: true,
    message: "Weekly availability saved.",
  };
}
