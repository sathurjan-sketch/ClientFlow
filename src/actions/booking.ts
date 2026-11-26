"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import {
  sendBookingCancellationEmail,
  sendBookingConfirmationEmails,
} from "@/lib/email";
import { prisma } from "@/lib/prisma";
import {
  generateAvailableSlots,
  parseDateString,
  zonedWallTimeToUtc,
} from "@/lib/slots";
import {
  type BookingActionState,
  type BookingField,
  bookingSchema,
} from "@/lib/validations/booking";

const DAY_BOUND_BUFFER_MS = 60 * 60_000;

const BOOKING_FIELDS = new Set<BookingField>([
  "serviceId",
  "startTimeIso",
  "clientName",
  "clientPhone",
  "clientEmail",
  "clientNotes",
]);

type BookingDomainErrorCode = "SERVICE_UNAVAILABLE" | "SLOT_UNAVAILABLE";

class BookingDomainError extends Error {
  readonly code: BookingDomainErrorCode;

  constructor(code: BookingDomainErrorCode) {
    super(code);
    this.code = code;
  }
}

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formatDateInTimeZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

export async function createBookingAction(
  _prevState: BookingActionState,
  formData: FormData
): Promise<BookingActionState> {
  const parsed = bookingSchema.safeParse({
    serviceId: getStringField(formData, "serviceId"),
    startTimeIso: getStringField(formData, "startTimeIso"),
    clientName: getStringField(formData, "clientName"),
    clientPhone: getStringField(formData, "clientPhone"),
    clientEmail: getStringField(formData, "clientEmail"),
    clientNotes: getStringField(formData, "clientNotes"),
  });

  if (!parsed.success) {
    const fieldErrors: BookingActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        typeof field === "string" &&
        BOOKING_FIELDS.has(field as BookingField) &&
        !fieldErrors[field as BookingField]
      ) {
        fieldErrors[field as BookingField] = issue.message;
      }
    }

    return {
      success: false,
      message: "Please review the highlighted fields.",
      fieldErrors,
    };
  }

  const {
    serviceId,
    startTimeIso,
    clientName,
    clientPhone,
    clientEmail,
    clientNotes,
  } = parsed.data;

  const requestedStart = new Date(startTimeIso);
  if (Number.isNaN(requestedStart.getTime())) {
    return {
      success: false,
      fieldErrors: {
        startTimeIso: "Please select a valid time slot.",
      },
    };
  }

  try {
    const created = await prisma.$transaction(
      async (tx) => {
        const service = await tx.service.findFirst({
          where: {
            id: serviceId,
            isActive: true,
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                slug: true,
                timezone: true,
              },
            },
          },
        });

        if (!service || !service.user.slug) {
          throw new BookingDomainError("SERVICE_UNAVAILABLE");
        }

        const providerTimezone = service.user.timezone;
        const dateStr = formatDateInTimeZone(requestedStart, providerTimezone);
        const parsedDate = parseDateString(dateStr);

        if (!parsedDate) {
          throw new BookingDomainError("SLOT_UNAVAILABLE");
        }

        const availability = await tx.availability.findUnique({
          where: {
            userId_dayOfWeek: {
              userId: service.userId,
              dayOfWeek: parsedDate.dayOfWeek,
            },
          },
          select: {
            startTime: true,
            endTime: true,
          },
        });

        if (!availability) {
          throw new BookingDomainError("SLOT_UNAVAILABLE");
        }

        const rawDayStartUtc = zonedWallTimeToUtc(
          dateStr,
          "00:00",
          providerTimezone
        );
        const rawDayEndUtc = zonedWallTimeToUtc(
          dateStr,
          "23:59",
          providerTimezone
        );

        const dayStartUtc = new Date(
          rawDayStartUtc.getTime() - DAY_BOUND_BUFFER_MS
        );
        const dayEndUtc = new Date(
          rawDayEndUtc.getTime() + DAY_BOUND_BUFFER_MS + 60_000
        );

        const existingBookings = await tx.booking.findMany({
          where: {
            userId: service.userId,
            status: { in: ["CONFIRMED", "PENDING"] },
            startTime: { lt: dayEndUtc },
            endTime: { gt: dayStartUtc },
          },
          select: {
            startTime: true,
            endTime: true,
          },
        });

        const availableSlots = generateAvailableSlots({
          dateStr,
          durationInMinutes: service.durationInMinutes,
          providerTimezone,
          availability,
          existingBookings,
        });

        const requestedIso = requestedStart.toISOString();
        const isSlotAvailable = availableSlots.some(
          (slot) => slot.startTimeIso === requestedIso
        );

        if (!isSlotAvailable) {
          throw new BookingDomainError("SLOT_UNAVAILABLE");
        }

        const endTime = new Date(
          requestedStart.getTime() + service.durationInMinutes * 60_000
        );

        const booking = await tx.booking.create({
          data: {
            serviceId: service.id,
            userId: service.userId,
            clientName,
            clientPhone,
            clientEmail,
            clientNotes,
            currency: service.currency,
            priceSnapshot: service.price,
            startTime: requestedStart,
            endTime,
            status: "CONFIRMED",
          },
          select: {
            id: true,
          },
        });

        return {
          bookingId: booking.id,
          slug: service.user.slug,
          serviceTitle: service.title,
          durationInMinutes: service.durationInMinutes,
          currency: service.currency,
          priceInCents: service.price,
          startTime: requestedStart,
          endTime,
          providerName: service.user.name || service.user.slug,
          providerEmail: service.user.email,
          providerTimezone,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    await sendBookingConfirmationEmails({
      bookingId: created.bookingId,
      clientName,
      clientPhone,
      clientEmail,
      clientNotes,
      serviceTitle: created.serviceTitle,
      durationInMinutes: created.durationInMinutes,
      currency: created.currency,
      priceInCents: created.priceInCents,
      startTime: created.startTime,
      endTime: created.endTime,
      providerName: created.providerName,
      providerEmail: created.providerEmail,
      providerTimezone: created.providerTimezone,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/bookings");
    revalidatePath(`/${created.slug}`);

    return {
      success: true,
      bookingId: created.bookingId,
      message: "Booking confirmed.",
    };
  } catch (error) {
    if (error instanceof BookingDomainError) {
      return {
        success: false,
        message:
          error.code === "SERVICE_UNAVAILABLE"
            ? "This service is currently unavailable for booking."
            : "That time slot is no longer available. Please select another time.",
      };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        success: false,
        message:
          "That time slot was just booked by someone else. Please choose another time.",
      };
    }

    return {
      success: false,
      message: "Unable to complete your booking right now. Please try again.",
    };
  }
}

export async function cancelBookingAction(
  bookingId: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();

  const trimmedId = bookingId.trim();
  if (!trimmedId) {
    return {
      success: false,
      message: "Booking not found.",
    };
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: trimmedId,
      userId: user.id,
    },
    select: {
      id: true,
      status: true,
      clientName: true,
      clientEmail: true,
      startTime: true,
      endTime: true,
      service: {
        select: {
          title: true,
        },
      },
    },
  });

  if (!booking) {
    return {
      success: false,
      message: "Booking not found.",
    };
  }

  if (booking.status === "CANCELLED") {
    return {
      success: false,
      message: "Booking is already cancelled.",
    };
  }

  if (booking.endTime <= new Date()) {
    return {
      success: false,
      message: "Past bookings cannot be cancelled.",
    };
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "CANCELLED" },
  });

  await sendBookingCancellationEmail({
    clientName: booking.clientName,
    clientEmail: booking.clientEmail,
    serviceTitle: booking.service.title,
    startTime: booking.startTime,
    endTime: booking.endTime,
    providerName: user.name || user.slug || "Provider",
    providerTimezone: user.timezone,
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  revalidatePath(`/booking/confirmation/${booking.id}`);
  if (user.slug) {
    revalidatePath(`/${user.slug}`);
  }

  return {
    success: true,
    message: "Booking cancelled.",
  };
}
