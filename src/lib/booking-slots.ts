import { prisma } from "@/lib/prisma";
import {
  type TimeSlot,
  generateAvailableSlots,
  parseDateString,
  zonedWallTimeToUtc,
} from "@/lib/slots";

const DAY_BOUND_BUFFER_MS = 60 * 60_000;

/**
 * Loads provider availability and overlapping bookings for a date, returning
 * available slots for an active service or null if not found/invalid.
 */
export async function getAvailableSlotsForService(params: {
  providerId: string;
  serviceId: string;
  dateStr: string;
}): Promise<{ slots: TimeSlot[]; providerTimezone: string } | null> {
  const { providerId, serviceId, dateStr } = params;

  const parsedDate = parseDateString(dateStr);
  if (!parsedDate) {
    return null;
  }

  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      userId: providerId,
      isActive: true,
    },
    select: {
      durationInMinutes: true,
      user: {
        select: {
          timezone: true,
          availabilities: {
            where: { dayOfWeek: parsedDate.dayOfWeek },
            select: {
              startTime: true,
              endTime: true,
            },
            take: 1,
          },
        },
      },
    },
  });

  if (!service) {
    return null;
  }

  const providerTimezone = service.user.timezone;
  const availability = service.user.availabilities[0] ?? null;

  if (!availability) {
    return {
      slots: [],
      providerTimezone,
    };
  }

  const rawDayStartUtc = zonedWallTimeToUtc(
    dateStr,
    "00:00",
    providerTimezone
  );
  const rawDayEndUtc = zonedWallTimeToUtc(dateStr, "23:59", providerTimezone);

  const dayStartUtc = new Date(
    rawDayStartUtc.getTime() - DAY_BOUND_BUFFER_MS
  );
  const dayEndUtc = new Date(
    rawDayEndUtc.getTime() + DAY_BOUND_BUFFER_MS + 60_000
  );

  const existingBookings = await prisma.booking.findMany({
    where: {
      userId: providerId,
      status: { in: ["CONFIRMED", "PENDING"] },
      startTime: { lt: dayEndUtc },
      endTime: { gt: dayStartUtc },
    },
    select: {
      startTime: true,
      endTime: true,
    },
  });

  const slots = generateAvailableSlots({
    dateStr,
    durationInMinutes: service.durationInMinutes,
    providerTimezone,
    availability,
    existingBookings,
  });

  return {
    slots,
    providerTimezone,
  };
}
