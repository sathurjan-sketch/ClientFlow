import { Suspense } from "react";
import { ProviderCalendar } from "@/components/dashboard/ProviderCalendar";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";

async function CalendarContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const todayDateStr = formatDateYYYYMMDDInZone(now, user.timezone);
  const windowStart = new Date(now.getTime() - 45 * 86_400_000);
  const windowEnd = new Date(now.getTime() + 120 * 86_400_000);
  const overrideStartStr = formatDateYYYYMMDDInZone(windowStart, user.timezone);

  const [services, availabilities, overrides, bookings] = await Promise.all([
    prisma.service.findMany({
      where: { userId: user.id, isActive: true },
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        maxHorizonDays: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: { dayOfWeek: true },
    }),
    prisma.scheduleOverride.findMany({
      where: {
        userId: user.id,
        date: { gte: overrideStartStr },
      },
      select: {
        id: true,
        date: true,
        isClosed: true,
        startTime: true,
        endTime: true,
        reason: true,
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: { in: ["CONFIRMED", "PENDING", "COMPLETED"] },
        startTime: { gte: windowStart, lte: windowEnd },
      },
      include: {
        service: {
          select: {
            id: true,
            title: true,
            durationInMinutes: true,
          },
        },
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  const enabledDaysOfWeek = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );

  return (
    <ProviderCalendar
      providerId={user.id}
      providerTimezone={user.timezone}
      todayDateStr={todayDateStr}
      nowMs={now.getTime()}
      services={services}
      enabledDaysOfWeek={enabledDaysOfWeek}
      overrides={overrides}
      bookings={bookings.map((booking) => ({
        id: booking.id,
        serviceId: booking.service.id,
        serviceTitle: booking.service.title,
        durationInMinutes: booking.service.durationInMinutes,
        currency: booking.currency,
        priceSnapshot: booking.priceSnapshot,
        startTimeIso: booking.startTime.toISOString(),
        endTimeIso: booking.endTime.toISOString(),
        dateStr: formatDateYYYYMMDDInZone(booking.startTime, user.timezone),
        status: booking.status,
        source: booking.source,
        clientName: booking.clientName,
        clientPhone: booking.clientPhone,
        clientEmail: booking.clientEmail,
        clientNotes: booking.clientNotes,
        manageToken: booking.manageToken,
      }))}
    />
  );
}

function CalendarSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <Skeleton className="h-16" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  );
}

export default function DashboardCalendarPage() {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarContent />
    </Suspense>
  );
}
