import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  type TimeSlot,
  generateAvailableSlots,
  parseDateString,
  zonedWallTimeToUtc,
} from "@/lib/slots";

const DAY_BOUND_BUFFER_MS = 6 * 60 * 60_000;

export type AvailableSlotsResult = {
  slots: TimeSlot[];
  providerTimezone: string;
  service: {
    id: string;
    title: string;
    durationInMinutes: number;
    price: number;
    currency: string;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    minNoticeMinutes: number;
    maxHorizonDays: number;
  };
  provider: {
    id: string;
    name: string | null;
    email: string;
    slug: string | null;
    timezone: string;
    phone: string | null;
    businessAddress: string | null;
    mapUrl: string | null;
    cancellationNoticeHours: number;
  };
};

type DbClient = typeof prisma | Prisma.TransactionClient;

/**
 * Queries availability intervals, date overrides, service rules, and active bookings
 * (inside or outside a Prisma transaction) to compute available slots for a date.
 */
export async function queryAvailableSlots(
  db: DbClient,
  params: {
    providerId: string;
    serviceId: string;
    dateStr: string;
    excludeBookingId?: string;
    manageToken?: string;
    allowInactiveService?: boolean;
    now?: Date;
  }
): Promise<AvailableSlotsResult | null> {
  const {
    providerId,
    serviceId,
    dateStr,
    excludeBookingId,
    manageToken,
    allowInactiveService = false,
    now,
  } = params;

  const parsedDate = parseDateString(dateStr);
  if (!parsedDate) {
    return null;
  }

  const service = await db.service.findFirst({
    where: {
      id: serviceId,
      userId: providerId,
      ...(allowInactiveService ? {} : { isActive: true }),
    },
    select: {
      id: true,
      title: true,
      durationInMinutes: true,
      price: true,
      currency: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      minNoticeMinutes: true,
      maxHorizonDays: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          slug: true,
          timezone: true,
          phone: true,
          businessAddress: true,
          mapUrl: true,
          cancellationNoticeHours: true,
          availabilities: {
            where: { dayOfWeek: parsedDate.dayOfWeek },
            select: {
              startTime: true,
              endTime: true,
            },
            orderBy: { startTime: "asc" },
          },
          scheduleOverrides: {
            where: { date: dateStr },
            select: {
              isClosed: true,
              startTime: true,
              endTime: true,
            },
          },
        },
      },
    },
  });

  if (!service) {
    return null;
  }

  const providerTimezone = service.user.timezone;
  const availabilities = service.user.availabilities;
  const overrides = service.user.scheduleOverrides;

  if (
    availabilities.length === 0 ||
    overrides.some((override) => override.isClosed)
  ) {
    return {
      slots: [],
      providerTimezone,
      service: {
        id: service.id,
        title: service.title,
        durationInMinutes: service.durationInMinutes,
        price: service.price,
        currency: service.currency,
        bufferBeforeMinutes: service.bufferBeforeMinutes,
        bufferAfterMinutes: service.bufferAfterMinutes,
        minNoticeMinutes: service.minNoticeMinutes,
        maxHorizonDays: service.maxHorizonDays,
      },
      provider: {
        id: service.user.id,
        name: service.user.name,
        email: service.user.email,
        slug: service.user.slug,
        timezone: service.user.timezone,
        phone: service.user.phone,
        businessAddress: service.user.businessAddress,
        mapUrl: service.user.mapUrl,
        cancellationNoticeHours: service.user.cancellationNoticeHours,
      },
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

  const existingBookings = await db.booking.findMany({
    where: {
      userId: providerId,
      status: { in: ["CONFIRMED", "PENDING"] },
      startTime: { lt: dayEndUtc },
      endTime: { gt: dayStartUtc },
      ...(excludeBookingId
        ? { id: { not: excludeBookingId } }
        : manageToken
          ? { manageToken: { not: manageToken } }
          : {}),
    },
    select: {
      startTime: true,
      endTime: true,
      service: {
        select: {
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
        },
      },
    },
  });

  const slots = generateAvailableSlots({
    dateStr,
    durationInMinutes: service.durationInMinutes,
    providerTimezone,
    availabilities,
    overrides,
    existingBookings: existingBookings.map((booking) => ({
      startTime: booking.startTime,
      endTime: booking.endTime,
      bufferBeforeMinutes: booking.service.bufferBeforeMinutes,
      bufferAfterMinutes: booking.service.bufferAfterMinutes,
    })),
    bufferBeforeMinutes: service.bufferBeforeMinutes,
    bufferAfterMinutes: service.bufferAfterMinutes,
    minNoticeMinutes: service.minNoticeMinutes,
    maxHorizonDays: service.maxHorizonDays,
    now,
  });

  return {
    slots,
    providerTimezone,
    service: {
      id: service.id,
      title: service.title,
      durationInMinutes: service.durationInMinutes,
      price: service.price,
      currency: service.currency,
      bufferBeforeMinutes: service.bufferBeforeMinutes,
      bufferAfterMinutes: service.bufferAfterMinutes,
      minNoticeMinutes: service.minNoticeMinutes,
      maxHorizonDays: service.maxHorizonDays,
    },
    provider: {
      id: service.user.id,
      name: service.user.name,
      email: service.user.email,
      slug: service.user.slug,
      timezone: service.user.timezone,
      phone: service.user.phone,
      businessAddress: service.user.businessAddress,
      mapUrl: service.user.mapUrl,
      cancellationNoticeHours: service.user.cancellationNoticeHours,
    },
  };
}

/**
 * Loads provider availability, overrides, service rules, and active bookings for a date,
 * returning available slots for an active service or null if not found/invalid.
 */
export async function getAvailableSlotsForService(params: {
  providerId: string;
  serviceId: string;
  dateStr: string;
  manageToken?: string;
}): Promise<{ slots: TimeSlot[]; providerTimezone: string } | null> {
  const result = await queryAvailableSlots(prisma, params);
  if (!result) {
    return null;
  }

  return {
    slots: result.slots,
    providerTimezone: result.providerTimezone,
  };
}
