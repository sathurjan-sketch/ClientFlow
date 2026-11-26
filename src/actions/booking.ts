"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  type BookingSource,
  type BookingStatus,
  Prisma,
} from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { queryAvailableSlots } from "@/lib/booking-slots";
import {
  sendBookingCancellationEmail,
  sendBookingConfirmationEmails,
} from "@/lib/email";
import {
  cancelPendingBookingReminders,
  recordEmailNotificationJob,
  scheduleBookingReminders,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";
import {
  ALLOWED_PROVIDER_BOOKING_STATUSES,
  type BookingActionState,
  type BookingField,
  bookingSchema,
  manualBookingSchema,
  rescheduleSlotSchema,
} from "@/lib/validations/booking";

const BOOKING_FIELDS = new Set<BookingField>([
  "serviceId",
  "startTimeIso",
  "clientName",
  "clientPhone",
  "clientEmail",
  "clientNotes",
  "source",
]);

type BookingDomainErrorCode =
  | "SERVICE_UNAVAILABLE"
  | "SLOT_UNAVAILABLE"
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "POLICY_WINDOW_EXPIRED"
  | "SAME_SLOT";

class BookingDomainError extends Error {
  readonly code: BookingDomainErrorCode;

  constructor(code: BookingDomainErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidateBookingViews(params: {
  slug?: string | null;
  bookingId: string;
  manageToken?: string | null;
}) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/calendar");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/payments");
  revalidatePath(`/booking/confirmation/${params.bookingId}`);
  if (params.manageToken) {
    revalidatePath(`/booking/manage/${params.manageToken}`);
  }
  if (params.slug) {
    revalidatePath(`/${params.slug}`);
  }
}

async function executeBookingCreation(params: {
  serviceId: string;
  startTimeIso: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  clientNotes: string | null;
  source: BookingSource;
  expectedUserId?: string;
}): Promise<BookingActionState> {
  const requestedStart = new Date(params.startTimeIso);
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
        const serviceLookup = await tx.service.findFirst({
          where: {
            id: params.serviceId,
            isActive: true,
            ...(params.expectedUserId ? { userId: params.expectedUserId } : {}),
          },
          select: {
            id: true,
            userId: true,
            user: {
              select: {
                timezone: true,
                slug: true,
              },
            },
          },
        });

        if (!serviceLookup || !serviceLookup.user.slug) {
          throw new BookingDomainError("SERVICE_UNAVAILABLE");
        }

        const dateStr = formatDateYYYYMMDDInZone(
          requestedStart,
          serviceLookup.user.timezone
        );

        const available = await queryAvailableSlots(tx, {
          providerId: serviceLookup.userId,
          serviceId: serviceLookup.id,
          dateStr,
        });

        if (!available) {
          throw new BookingDomainError("SERVICE_UNAVAILABLE");
        }

        const requestedIso = requestedStart.toISOString();
        const isSlotAvailable = available.slots.some(
          (slot) => slot.startTimeIso === requestedIso
        );

        if (!isSlotAvailable) {
          throw new BookingDomainError("SLOT_UNAVAILABLE");
        }

        const endTime = new Date(
          requestedStart.getTime() + available.service.durationInMinutes * 60_000
        );
        const manageToken = crypto.randomBytes(24).toString("hex");

        const booking = await tx.booking.create({
          data: {
            serviceId: available.service.id,
            userId: available.provider.id,
            clientName: params.clientName,
            clientPhone: params.clientPhone,
            clientEmail: params.clientEmail,
            clientNotes: params.clientNotes,
            currency: available.service.currency,
            priceSnapshot: available.service.price,
            manageToken,
            source: params.source,
            startTime: requestedStart,
            endTime,
            status: "CONFIRMED",
          },
          select: {
            id: true,
            manageToken: true,
          },
        });

        return {
          providerId: available.provider.id,
          bookingId: booking.id,
          manageToken: booking.manageToken,
          slug: available.provider.slug,
          serviceTitle: available.service.title,
          durationInMinutes: available.service.durationInMinutes,
          currency: available.service.currency,
          priceInCents: available.service.price,
          startTime: requestedStart,
          endTime,
          providerName:
            available.provider.name || available.provider.slug || "Provider",
          providerEmail: available.provider.email,
          providerTimezone: available.providerTimezone,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    const { clientOutcome } = await sendBookingConfirmationEmails({
      bookingId: created.bookingId,
      manageToken: created.manageToken,
      clientName: params.clientName,
      clientPhone: params.clientPhone,
      clientEmail: params.clientEmail,
      clientNotes: params.clientNotes,
      serviceTitle: created.serviceTitle,
      durationInMinutes: created.durationInMinutes,
      currency: created.currency,
      priceInCents: created.priceInCents,
      startTime: created.startTime,
      endTime: created.endTime,
      providerName: created.providerName,
      providerEmail: created.providerEmail,
      providerTimezone: created.providerTimezone,
      eventType: "BOOKED",
    });

    await Promise.all([
      recordEmailNotificationJob({
        userId: created.providerId,
        bookingId: created.bookingId,
        eventType: "CONFIRMATION",
        recipient: params.clientEmail || params.clientPhone || "none",
        status: clientOutcome.status,
        lastError: clientOutcome.error,
      }),
      scheduleBookingReminders({
        userId: created.providerId,
        bookingId: created.bookingId,
        recipient: params.clientEmail,
        startTime: created.startTime,
      }),
    ]);

    revalidateBookingViews({
      slug: created.slug,
      bookingId: created.bookingId,
      manageToken: created.manageToken,
    });

    return {
      success: true,
      bookingId: created.bookingId,
      manageToken: created.manageToken,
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
      message: "Unable to complete booking right now. Please try again.",
    };
  }
}

export async function createBookingAction(
  _prevState: BookingActionState,
  formData: FormData
): Promise<BookingActionState> {
  // Hidden honeypot check to silently drop automated spam submissions without touching DB
  if (getStringField(formData, "website").trim().length > 0) {
    return {
      success: false,
      message: "Unable to complete booking right now. Please try again.",
    };
  }

  const hdrs = await headers();
  const clientIp = getClientIpFromHeaders(hdrs);
  const ipRate = checkRateLimit({
    key: `booking-create:ip:${clientIp}`,
    limit: 10,
    windowMs: 10 * 60_000,
  });

  if (!ipRate.allowed) {
    return {
      success: false,
      message: `Too many booking attempts. Please wait ${ipRate.retryAfterSeconds} seconds and try again.`,
    };
  }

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

  const contactKey = parsed.data.clientPhone || parsed.data.clientEmail;
  if (contactKey) {
    const contactRate = checkRateLimit({
      key: `booking-create:contact:${contactKey.toLowerCase()}`,
      limit: 5,
      windowMs: 10 * 60_000,
    });
    if (!contactRate.allowed) {
      return {
        success: false,
        message: `Too many booking attempts for this contact. Please wait ${contactRate.retryAfterSeconds} seconds and try again.`,
      };
    }
  }

  return executeBookingCreation({
    ...parsed.data,
    source: "PUBLIC_LINK",
  });
}

export async function createManualBookingAction(
  _prevState: BookingActionState,
  formData: FormData
): Promise<BookingActionState> {
  const user = await requireCurrentUser();

  const parsed = manualBookingSchema.safeParse({
    serviceId: getStringField(formData, "serviceId"),
    startTimeIso: getStringField(formData, "startTimeIso"),
    clientName: getStringField(formData, "clientName"),
    clientPhone: getStringField(formData, "clientPhone"),
    clientEmail: getStringField(formData, "clientEmail"),
    clientNotes: getStringField(formData, "clientNotes"),
    source: getStringField(formData, "source") || "MANUAL_PHONE",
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

  return executeBookingCreation({
    serviceId: parsed.data.serviceId,
    startTimeIso: parsed.data.startTimeIso,
    clientName: parsed.data.clientName,
    clientPhone: parsed.data.clientPhone,
    clientEmail: parsed.data.clientEmail,
    clientNotes: parsed.data.clientNotes,
    source: parsed.data.source,
    expectedUserId: user.id,
  });
}

async function executeAtomicReschedule(params: {
  where: Prisma.BookingWhereInput;
  newStartTimeIso: string;
  enforceNoticeHours: boolean;
  updatedBy: "PROVIDER" | "CLIENT";
}): Promise<{ success: boolean; message: string }> {
  const parsedSlot = rescheduleSlotSchema.safeParse({
    newStartTimeIso: params.newStartTimeIso,
  });

  if (!parsedSlot.success) {
    return {
      success: false,
      message:
        parsedSlot.error.issues[0]?.message ??
        "Please select a valid new time slot.",
    };
  }

  const newStart = new Date(parsedSlot.data.newStartTimeIso);
  if (Number.isNaN(newStart.getTime())) {
    return {
      success: false,
      message: "Please select a valid new time slot.",
    };
  }

  try {
    const rescheduled = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findFirst({
          where: params.where,
          select: {
            id: true,
            userId: true,
            serviceId: true,
            status: true,
            startTime: true,
            clientName: true,
            clientPhone: true,
            clientEmail: true,
            clientNotes: true,
            currency: true,
            priceSnapshot: true,
            manageToken: true,
            user: {
              select: {
                name: true,
                slug: true,
                email: true,
                timezone: true,
                cancellationNoticeHours: true,
              },
            },
          },
        });

        if (!booking) {
          throw new BookingDomainError("NOT_FOUND");
        }

        if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") {
          throw new BookingDomainError(
            "INVALID_STATUS",
            "Only confirmed or pending bookings can be rescheduled."
          );
        }

        const now = new Date();
        if (booking.startTime <= now) {
          throw new BookingDomainError(
            "INVALID_STATUS",
            "Past bookings cannot be rescheduled."
          );
        }

        if (params.enforceNoticeHours) {
          const hoursUntilStart =
            (booking.startTime.getTime() - now.getTime()) / 3_600_000;
          if (hoursUntilStart < booking.user.cancellationNoticeHours) {
            throw new BookingDomainError(
              "POLICY_WINDOW_EXPIRED",
              `Rescheduling requires at least ${booking.user.cancellationNoticeHours} hours notice before the appointment.`
            );
          }
        }

        const newStartIso = newStart.toISOString();
        if (booking.startTime.toISOString() === newStartIso) {
          throw new BookingDomainError(
            "SAME_SLOT",
            "Please select a different time slot."
          );
        }

        const dateStr = formatDateYYYYMMDDInZone(
          newStart,
          booking.user.timezone
        );

        const available = await queryAvailableSlots(tx, {
          providerId: booking.userId,
          serviceId: booking.serviceId,
          dateStr,
          excludeBookingId: booking.id,
          allowInactiveService: true,
          now,
        });

        if (!available) {
          throw new BookingDomainError("SERVICE_UNAVAILABLE");
        }

        const isNewSlotAvailable = available.slots.some(
          (slot) => slot.startTimeIso === newStartIso
        );

        if (!isNewSlotAvailable) {
          throw new BookingDomainError(
            "SLOT_UNAVAILABLE",
            "That new time slot is no longer available. Your original booking was kept."
          );
        }

        const newEnd = new Date(
          newStart.getTime() + available.service.durationInMinutes * 60_000
        );

        await tx.booking.update({
          where: { id: booking.id },
          data: {
            startTime: newStart,
            endTime: newEnd,
            statusUpdatedBy: params.updatedBy,
            statusUpdatedAt: now,
          },
        });

        return {
          providerId: booking.userId,
          bookingId: booking.id,
          manageToken: booking.manageToken,
          slug: booking.user.slug,
          providerName: booking.user.name || booking.user.slug || "Provider",
          providerEmail: booking.user.email,
          providerTimezone: booking.user.timezone,
          serviceTitle: available.service.title,
          durationInMinutes: available.service.durationInMinutes,
          currency: booking.currency,
          priceSnapshot: booking.priceSnapshot,
          clientName: booking.clientName,
          clientPhone: booking.clientPhone,
          clientEmail: booking.clientEmail,
          clientNotes: booking.clientNotes,
          newStart,
          newEnd,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    await cancelPendingBookingReminders(rescheduled.bookingId);

    const { clientOutcome } = await sendBookingConfirmationEmails({
      bookingId: rescheduled.bookingId,
      manageToken: rescheduled.manageToken,
      clientName: rescheduled.clientName,
      clientPhone: rescheduled.clientPhone,
      clientEmail: rescheduled.clientEmail,
      clientNotes: rescheduled.clientNotes,
      serviceTitle: rescheduled.serviceTitle,
      durationInMinutes: rescheduled.durationInMinutes,
      currency: rescheduled.currency,
      priceInCents: rescheduled.priceSnapshot,
      startTime: rescheduled.newStart,
      endTime: rescheduled.newEnd,
      providerName: rescheduled.providerName,
      providerEmail: rescheduled.providerEmail,
      providerTimezone: rescheduled.providerTimezone,
      eventType: "RESCHEDULED",
    });

    await Promise.all([
      recordEmailNotificationJob({
        userId: rescheduled.providerId,
        bookingId: rescheduled.bookingId,
        eventType: "RESCHEDULE",
        recipient:
          rescheduled.clientEmail || rescheduled.clientPhone || "none",
        status: clientOutcome.status,
        lastError: clientOutcome.error,
      }),
      scheduleBookingReminders({
        userId: rescheduled.providerId,
        bookingId: rescheduled.bookingId,
        recipient: rescheduled.clientEmail,
        startTime: rescheduled.newStart,
      }),
    ]);

    revalidateBookingViews({
      slug: rescheduled.slug,
      bookingId: rescheduled.bookingId,
      manageToken: rescheduled.manageToken,
    });

    return {
      success: true,
      message: "Appointment rescheduled successfully.",
    };
  } catch (error) {
    if (error instanceof BookingDomainError) {
      return {
        success: false,
        message: error.message,
      };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        success: false,
        message:
          "That time slot was just claimed by another client. Your original booking was kept.",
      };
    }

    return {
      success: false,
      message: "Unable to reschedule right now. Your original booking was kept.",
    };
  }
}

export async function rescheduleBookingAction(
  bookingId: string,
  newStartTimeIso: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();
  const trimmedId = bookingId.trim();
  if (!trimmedId) {
    return { success: false, message: "Booking not found." };
  }

  return executeAtomicReschedule({
    where: { id: trimmedId, userId: user.id },
    newStartTimeIso,
    enforceNoticeHours: false,
    updatedBy: "PROVIDER",
  });
}

export async function rescheduleGuestBookingAction(
  manageToken: string,
  newStartTimeIso: string
): Promise<{ success: boolean; message: string }> {
  const trimmedToken = manageToken.trim();
  if (!trimmedToken) {
    return { success: false, message: "Booking link is invalid." };
  }

  const hdrs = await headers();
  const clientIp = getClientIpFromHeaders(hdrs);
  const ipRate = checkRateLimit({
    key: `guest-reschedule:ip:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60_000,
  });
  const tokenRate = checkRateLimit({
    key: `guest-reschedule:token:${trimmedToken}`,
    limit: 15,
    windowMs: 10 * 60_000,
  });

  if (!ipRate.allowed || !tokenRate.allowed) {
    const waitSeconds = Math.max(
      ipRate.retryAfterSeconds,
      tokenRate.retryAfterSeconds
    );
    return {
      success: false,
      message: `Too many reschedule attempts. Please wait ${waitSeconds} seconds and try again.`,
    };
  }

  return executeAtomicReschedule({
    where: { manageToken: trimmedToken },
    newStartTimeIso,
    enforceNoticeHours: true,
    updatedBy: "CLIENT",
  });
}

const ALLOWED_STATUS_SET = new Set<string>(ALLOWED_PROVIDER_BOOKING_STATUSES);

export async function updateBookingStatusAction(
  bookingId: string,
  newStatus: BookingStatus
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();

  const trimmedId = bookingId.trim();
  if (!trimmedId || !ALLOWED_STATUS_SET.has(newStatus)) {
    return {
      success: false,
      message: "Invalid booking status request.",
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
      manageToken: true,
      clientName: true,
      clientPhone: true,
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

  if (booking.status === newStatus) {
    return {
      success: false,
      message: `Booking is already marked as ${newStatus.toLowerCase().replace("_", "-")}.`,
    };
  }

  if (newStatus === "CANCELLED" && booking.endTime <= new Date()) {
    return {
      success: false,
      message: "Past bookings cannot be cancelled.",
    };
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: newStatus,
      statusUpdatedBy: "PROVIDER",
      statusUpdatedAt: new Date(),
    },
  });

  if (newStatus === "CANCELLED") {
    await cancelPendingBookingReminders(booking.id);

    const cancelOutcome = await sendBookingCancellationEmail({
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      serviceTitle: booking.service.title,
      startTime: booking.startTime,
      endTime: booking.endTime,
      providerName: user.name || user.slug || "Provider",
      providerTimezone: user.timezone,
    });

    await recordEmailNotificationJob({
      userId: user.id,
      bookingId: booking.id,
      eventType: "CANCELLATION",
      recipient: booking.clientEmail || booking.clientPhone || "none",
      status: cancelOutcome.status,
      lastError: cancelOutcome.error,
    });
  } else if (newStatus === "NO_SHOW") {
    await cancelPendingBookingReminders(booking.id);
  }

  revalidateBookingViews({
    slug: user.slug,
    bookingId: booking.id,
    manageToken: booking.manageToken,
  });

  const labelByStatus: Record<BookingStatus, string> = {
    CONFIRMED: "Booking confirmed.",
    PENDING: "Booking marked pending.",
    COMPLETED: "Booking marked completed.",
    CANCELLED: "Booking cancelled.",
    NO_SHOW: "Booking marked no-show.",
  };

  return {
    success: true,
    message: labelByStatus[newStatus],
  };
}

export async function cancelBookingAction(
  bookingId: string
): Promise<{ success: boolean; message: string }> {
  return updateBookingStatusAction(bookingId, "CANCELLED");
}

export async function cancelGuestBookingAction(
  manageToken: string
): Promise<{ success: boolean; message: string }> {
  const trimmedToken = manageToken.trim();
  if (!trimmedToken) {
    return { success: false, message: "Booking link is invalid." };
  }

  const hdrs = await headers();
  const clientIp = getClientIpFromHeaders(hdrs);
  const ipRate = checkRateLimit({
    key: `guest-cancel:ip:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60_000,
  });
  const tokenRate = checkRateLimit({
    key: `guest-cancel:token:${trimmedToken}`,
    limit: 15,
    windowMs: 10 * 60_000,
  });

  if (!ipRate.allowed || !tokenRate.allowed) {
    const waitSeconds = Math.max(
      ipRate.retryAfterSeconds,
      tokenRate.retryAfterSeconds
    );
    return {
      success: false,
      message: `Too many cancellation attempts. Please wait ${waitSeconds} seconds and try again.`,
    };
  }

  const booking = await prisma.booking.findUnique({
    where: { manageToken: trimmedToken },
    select: {
      id: true,
      userId: true,
      status: true,
      manageToken: true,
      clientName: true,
      clientPhone: true,
      clientEmail: true,
      startTime: true,
      endTime: true,
      service: {
        select: { title: true },
      },
      user: {
        select: {
          name: true,
          slug: true,
          timezone: true,
          cancellationNoticeHours: true,
        },
      },
    },
  });

  if (!booking) {
    return { success: false, message: "Booking not found." };
  }

  if (booking.status === "CANCELLED") {
    return { success: false, message: "This booking is already cancelled." };
  }

  if (booking.status === "COMPLETED" || booking.status === "NO_SHOW") {
    return {
      success: false,
      message: "Completed or closed bookings cannot be cancelled.",
    };
  }

  const now = new Date();
  if (booking.startTime <= now) {
    return { success: false, message: "Past bookings cannot be cancelled." };
  }

  const hoursUntilStart =
    (booking.startTime.getTime() - now.getTime()) / 3_600_000;
  if (hoursUntilStart < booking.user.cancellationNoticeHours) {
    return {
      success: false,
      message: `Cancellation requires at least ${booking.user.cancellationNoticeHours} hours notice before your appointment. Please contact the provider directly.`,
    };
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "CANCELLED",
      statusUpdatedBy: "CLIENT",
      statusUpdatedAt: now,
    },
  });

  await cancelPendingBookingReminders(booking.id);

  const cancelOutcome = await sendBookingCancellationEmail({
    clientName: booking.clientName,
    clientEmail: booking.clientEmail,
    serviceTitle: booking.service.title,
    startTime: booking.startTime,
    endTime: booking.endTime,
    providerName: booking.user.name || booking.user.slug || "Provider",
    providerTimezone: booking.user.timezone,
  });

  await recordEmailNotificationJob({
    userId: booking.userId,
    bookingId: booking.id,
    eventType: "CANCELLATION",
    recipient: booking.clientEmail || booking.clientPhone || "none",
    status: cancelOutcome.status,
    lastError: cancelOutcome.error,
  });

  revalidateBookingViews({
    slug: booking.user.slug,
    bookingId: booking.id,
    manageToken: booking.manageToken,
  });

  return {
    success: true,
    message:
      "Your appointment has been cancelled and the time slot was released.",
  };
}
