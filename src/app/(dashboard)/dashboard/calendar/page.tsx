import { Suspense } from "react";
import { ProviderCalendar } from "@/components/dashboard/ProviderCalendar";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
} from "@/lib/slots";

async function CalendarContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const todayDateStr = formatDateYYYYMMDDInZone(now, user.timezone);
  const windowStart = new Date(now.getTime() - 45 * 86_400_000);
  const windowEnd = new Date(now.getTime() + 120 * 86_400_000);
  const overrideStartStr = formatDateYYYYMMDDInZone(windowStart, user.timezone);

  const [allServices, availabilities, overrides, bookings] = await Promise.all([
    prisma.service.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        maxHorizonDays: true,
        isActive: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: {
        dayOfWeek: true,
        startTime: true,
        endTime: true,
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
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
        status: { in: ["CONFIRMED", "PENDING", "COMPLETED", "CANCELLED"] },
        startTime: { gte: windowStart, lte: windowEnd },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
        status: true,
        paymentStatus: true,
        source: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        clientNotes: true,
        currency: true,
        priceSnapshot: true,
        manageToken: true,
        service: {
          select: {
            id: true,
            title: true,
            durationInMinutes: true,
          },
        },
        payments: {
          orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            amount: true,
            currency: true,
            method: true,
            type: true,
            reference: true,
            notes: true,
            recordedAt: true,
          },
        },
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  const enabledDaysOfWeek = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );
  const activeServices = allServices.filter((svc) => svc.isActive);

  return (
    <ProviderCalendar
      providerId={user.id}
      providerTimezone={user.timezone}
      todayDateStr={todayDateStr}
      nowMs={now.getTime()}
      services={activeServices}
      filterServices={allServices.map((svc) => ({
        id: svc.id,
        title: svc.title,
      }))}
      availabilities={availabilities}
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
        paymentStatus: booking.paymentStatus,
        source: booking.source,
        clientName: booking.clientName,
        clientPhone: booking.clientPhone,
        clientEmail: booking.clientEmail,
        clientNotes: booking.clientNotes,
        manageToken: booking.manageToken,
        paymentRecords: booking.payments.map((p) => ({
          id: p.id,
          amount: p.amount,
          currency: p.currency,
          method: p.method,
          type: p.type,
          reference: p.reference,
          notes: p.notes,
          paidAtLabel: `${formatDateDDMMYYYY(
            p.recordedAt,
            user.timezone
          )} · ${formatUtcTimeInZone(p.recordedAt, user.timezone)}`,
        })),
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
