import { NextResponse } from "next/server";
import { sendBookingReminderEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

async function processDueReminders(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();

  const dueJobs = await prisma.notificationJob.findMany({
    where: {
      status: "PENDING",
      channel: "EMAIL",
      eventType: { in: ["REMINDER_24H", "REMINDER_1H"] },
      scheduledFor: { lte: now },
      attempts: { lt: 3 },
    },
    include: {
      booking: {
        select: {
          id: true,
          status: true,
          manageToken: true,
          clientName: true,
          clientEmail: true,
          startTime: true,
          endTime: true,
          service: {
            select: {
              title: true,
              durationInMinutes: true,
            },
          },
        },
      },
      user: {
        select: {
          name: true,
          slug: true,
          timezone: true,
        },
      },
    },
    orderBy: { scheduledFor: "asc" },
    take: 50,
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const job of dueJobs) {
    const booking = job.booking;
    if (
      !booking ||
      booking.status !== "CONFIRMED" ||
      booking.startTime <= now ||
      !booking.clientEmail
    ) {
      await prisma.notificationJob.update({
        where: { id: job.id },
        data: {
          status: "SKIPPED",
          lastError: "Booking is no longer active or lacks email recipient.",
        },
      });
      skipped += 1;
      continue;
    }

    const windowLabel =
      job.eventType === "REMINDER_1H" ? "in about 1 hour" : "in 24 hours";

    const outcome = await sendBookingReminderEmail({
      bookingId: booking.id,
      manageToken: booking.manageToken,
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      serviceTitle: booking.service.title,
      durationInMinutes: booking.service.durationInMinutes,
      startTime: booking.startTime,
      endTime: booking.endTime,
      providerName: job.user.name || job.user.slug || "Provider",
      providerTimezone: job.user.timezone,
      reminderWindowLabel: windowLabel,
    });

    const nextAttempts = job.attempts + 1;

    if (outcome.status === "SENT") {
      await prisma.notificationJob.update({
        where: { id: job.id },
        data: {
          status: "SENT",
          attempts: nextAttempts,
          sentAt: new Date(),
          lastError: null,
        },
      });
      sent += 1;
    } else if (outcome.status === "SKIPPED") {
      await prisma.notificationJob.update({
        where: { id: job.id },
        data: {
          status: "SKIPPED",
          attempts: nextAttempts,
          lastError: outcome.error ?? null,
        },
      });
      skipped += 1;
    } else {
      await prisma.notificationJob.update({
        where: { id: job.id },
        data: {
          status: nextAttempts >= 3 ? "FAILED" : "PENDING",
          attempts: nextAttempts,
          lastError: outcome.error ?? "Delivery failed",
        },
      });
      failed += 1;
    }
  }

  return NextResponse.json(
    {
      processed: dueJobs.length,
      sent,
      failed,
      skipped,
    },
    { status: 200 }
  );
}

export async function GET(request: Request) {
  return processDueReminders(request);
}

export async function POST(request: Request) {
  return processDueReminders(request);
}
