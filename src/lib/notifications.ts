import type { NotificationStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type NotificationEventType =
  | "CONFIRMATION"
  | "CANCELLATION"
  | "RESCHEDULE"
  | "REMINDER_24H"
  | "REMINDER_1H";

const HOUR_MS = 3_600_000;

/**
 * Persists a NotificationJob audit log entry for an immediate booking email dispatch.
 */
export async function recordEmailNotificationJob(params: {
  userId: string;
  bookingId: string;
  eventType: "CONFIRMATION" | "CANCELLATION" | "RESCHEDULE";
  recipient: string;
  status: NotificationStatus;
  lastError?: string | null;
}): Promise<void> {
  try {
    await prisma.notificationJob.create({
      data: {
        userId: params.userId,
        bookingId: params.bookingId,
        channel: "EMAIL",
        eventType: params.eventType,
        recipient: params.recipient,
        status: params.status,
        attempts: params.status === "SKIPPED" ? 0 : 1,
        lastError: params.lastError ?? null,
        scheduledFor: new Date(),
        sentAt: params.status === "SENT" ? new Date() : null,
      },
    });
  } catch {
    console.error("[notifications] Failed to persist NotificationJob log.");
  }
}

/**
 * Schedules 24-hour and 1-hour future reminder jobs when an appointment has a recipient email.
 */
export async function scheduleBookingReminders(params: {
  userId: string;
  bookingId: string;
  recipient: string | null;
  startTime: Date;
  now?: Date;
}): Promise<void> {
  const trimmedRecipient = params.recipient?.trim();
  if (!trimmedRecipient) {
    return;
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const jobs: Array<{
    userId: string;
    bookingId: string;
    channel: string;
    eventType: "REMINDER_24H" | "REMINDER_1H";
    recipient: string;
    status: "PENDING";
    scheduledFor: Date;
  }> = [];

  const reminder24hMs = params.startTime.getTime() - 24 * HOUR_MS;
  if (reminder24hMs > nowMs) {
    jobs.push({
      userId: params.userId,
      bookingId: params.bookingId,
      channel: "EMAIL",
      eventType: "REMINDER_24H",
      recipient: trimmedRecipient,
      status: "PENDING",
      scheduledFor: new Date(reminder24hMs),
    });
  }

  const reminder1hMs = params.startTime.getTime() - 1 * HOUR_MS;
  if (reminder1hMs > nowMs) {
    jobs.push({
      userId: params.userId,
      bookingId: params.bookingId,
      channel: "EMAIL",
      eventType: "REMINDER_1H",
      recipient: trimmedRecipient,
      status: "PENDING",
      scheduledFor: new Date(reminder1hMs),
    });
  }

  if (jobs.length === 0) {
    return;
  }

  try {
    await prisma.notificationJob.createMany({ data: jobs });
  } catch {
    console.error("[notifications] Failed to enqueue booking reminders.");
  }
}

/**
 * Marks any pending reminder jobs for a booking as SKIPPED when cancelled or rescheduled.
 */
export async function cancelPendingBookingReminders(
  bookingId: string
): Promise<void> {
  try {
    await prisma.notificationJob.updateMany({
      where: {
        bookingId,
        status: "PENDING",
      },
      data: {
        status: "SKIPPED",
        lastError: "Cancelled or rescheduled before dispatch.",
      },
    });
  } catch {
    console.error("[notifications] Failed to cancel pending reminders.");
  }
}
