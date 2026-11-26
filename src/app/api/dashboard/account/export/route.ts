import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await requireCurrentUser();
  const dateStamp = formatDateYYYYMMDDInZone(new Date(), user.timezone);

  const [
    profile,
    services,
    availabilities,
    scheduleOverrides,
    bookings,
    paymentRecords,
    clientNotes,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        name: true,
        slug: true,
        timezone: true,
        currency: true,
        phone: true,
        bio: true,
        businessAddress: true,
        mapUrl: true,
        cancellationNoticeHours: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.service.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        title: true,
        description: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        locationType: true,
        locationDetails: true,
        paymentPolicy: true,
        depositAmount: true,
        bufferBeforeMinutes: true,
        bufferAfterMinutes: true,
        minNoticeMinutes: true,
        maxHorizonDays: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.scheduleOverride.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        date: true,
        isClosed: true,
        startTime: true,
        endTime: true,
        reason: true,
        createdAt: true,
      },
      orderBy: { date: "asc" },
    }),
    prisma.booking.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        serviceId: true,
        startTime: true,
        endTime: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        clientNotes: true,
        currency: true,
        priceSnapshot: true,
        status: true,
        paymentStatus: true,
        source: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { startTime: "desc" },
    }),
    prisma.paymentRecord.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        bookingId: true,
        type: true,
        method: true,
        amount: true,
        currency: true,
        reference: true,
        notes: true,
        recordedAt: true,
        createdAt: true,
      },
      orderBy: { recordedAt: "desc" },
    }),
    prisma.clientNote.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        contactKey: true,
        displayName: true,
        phone: true,
        email: true,
        whatsappOptIn: true,
        privateNotes: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    schemaVersion: "clientflow-pdpa-v1",
    user: profile,
    services,
    availabilities,
    scheduleOverrides,
    bookings,
    paymentRecords,
    clientNotes,
  };

  const body = JSON.stringify(exportPayload, null, 2);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientflow-backup-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
