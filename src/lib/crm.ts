import { prisma } from "@/lib/prisma";
import { normalizeClientPhone } from "@/lib/sri-lanka";

export type CrmBookingSummary = {
  id: string;
  serviceId: string;
  serviceTitle: string;
  durationInMinutes: number;
  startTimeIso: string;
  endTimeIso: string;
  status: string;
  paymentStatus: string;
  currency: string;
  priceSnapshot: number;
  manageToken: string;
};

export type CrmClientRecord = {
  contactKey: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  whatsappOptIn: boolean;
  privateNotes: string | null;
  totalBookings: number;
  completedVisits: number;
  cancelledCount: number;
  noShowCount: number;
  isReturning: boolean;
  recordedSpendingLkr: number;
  recordedSpendingUsd: number;
  lastVisitIso: string | null;
  nextBooking: {
    id: string;
    startTimeIso: string;
    endTimeIso: string;
    serviceTitle: string;
    status: string;
  } | null;
  bookings: CrmBookingSummary[];
};

/**
 * Derives a stable CRM grouping key for a client contact:
 * normalized mobile phone (+947...), else lowercased email, else "name:<lowercasedName>".
 */
export function buildClientContactKey(params: {
  clientPhone?: string | null;
  clientEmail?: string | null;
  clientName: string;
}): string {
  const rawPhone = params.clientPhone?.trim();
  if (rawPhone) {
    return normalizeClientPhone(rawPhone) ?? rawPhone.replace(/[\s()-]+/g, "");
  }

  const rawEmail = params.clientEmail?.trim().toLowerCase();
  if (rawEmail) {
    return rawEmail;
  }

  return `name:${params.clientName.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

/**
 * Aggregates provider-scoped bookings, payment records, and private CRM notes
 * into deduplicated client profiles ordered by most recent activity.
 */
export async function getProviderCrmClients(
  userId: string,
  now = new Date()
): Promise<CrmClientRecord[]> {
  const [bookings, clientNotes] = await Promise.all([
    prisma.booking.findMany({
      where: { userId },
      select: {
        id: true,
        serviceId: true,
        startTime: true,
        endTime: true,
        status: true,
        paymentStatus: true,
        currency: true,
        priceSnapshot: true,
        manageToken: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        service: {
          select: {
            id: true,
            title: true,
            durationInMinutes: true,
          },
        },
        payments: {
          select: {
            type: true,
            amount: true,
            currency: true,
          },
        },
      },
      orderBy: { startTime: "desc" },
    }),
    prisma.clientNote.findMany({
      where: { userId },
      select: {
        contactKey: true,
        displayName: true,
        phone: true,
        email: true,
        whatsappOptIn: true,
        privateNotes: true,
        updatedAt: true,
      },
    }),
  ]);

  const notesByKey = new Map(
    clientNotes.map((note) => [note.contactKey, note])
  );

  type MutableAccumulator = {
    contactKey: string;
    displayName: string;
    phone: string | null;
    email: string | null;
    totalBookings: number;
    completedVisits: number;
    cancelledCount: number;
    noShowCount: number;
    recordedSpendingLkr: number;
    recordedSpendingUsd: number;
    lastVisitMs: number | null;
    nextBooking: CrmClientRecord["nextBooking"];
    nextBookingMs: number | null;
    latestActivityMs: number;
    bookings: CrmBookingSummary[];
  };

  const nowMs = now.getTime();
  const clientMap = new Map<string, MutableAccumulator>();

  for (const booking of bookings) {
    const contactKey = buildClientContactKey({
      clientPhone: booking.clientPhone,
      clientEmail: booking.clientEmail,
      clientName: booking.clientName,
    });

    let acc = clientMap.get(contactKey);
    const startMs = booking.startTime.getTime();

    if (!acc) {
      acc = {
        contactKey,
        displayName: booking.clientName,
        phone: booking.clientPhone,
        email: booking.clientEmail,
        totalBookings: 0,
        completedVisits: 0,
        cancelledCount: 0,
        noShowCount: 0,
        recordedSpendingLkr: 0,
        recordedSpendingUsd: 0,
        lastVisitMs: null,
        nextBooking: null,
        nextBookingMs: null,
        latestActivityMs: startMs,
        bookings: [],
      };
      clientMap.set(contactKey, acc);
    }

    if (!acc.phone && booking.clientPhone) {
      acc.phone = booking.clientPhone;
    }
    if (!acc.email && booking.clientEmail) {
      acc.email = booking.clientEmail;
    }

    acc.totalBookings += 1;
    if (booking.status === "COMPLETED") acc.completedVisits += 1;
    if (booking.status === "CANCELLED") acc.cancelledCount += 1;
    if (booking.status === "NO_SHOW") acc.noShowCount += 1;

    for (const payment of booking.payments) {
      const signed =
        payment.type === "REFUND" ? -payment.amount : payment.amount;
      if (payment.currency.toUpperCase() === "USD") {
        acc.recordedSpendingUsd += signed;
      } else {
        acc.recordedSpendingLkr += signed;
      }
    }

    if (startMs <= nowMs && booking.status !== "CANCELLED") {
      if (acc.lastVisitMs === null || startMs > acc.lastVisitMs) {
        acc.lastVisitMs = startMs;
      }
    }

    if (
      startMs > nowMs &&
      (booking.status === "CONFIRMED" || booking.status === "PENDING")
    ) {
      if (acc.nextBookingMs === null || startMs < acc.nextBookingMs) {
        acc.nextBookingMs = startMs;
        acc.nextBooking = {
          id: booking.id,
          startTimeIso: booking.startTime.toISOString(),
          endTimeIso: booking.endTime.toISOString(),
          serviceTitle: booking.service.title,
          status: booking.status,
        };
      }
    }

    if (startMs > acc.latestActivityMs) {
      acc.latestActivityMs = startMs;
    }

    acc.bookings.push({
      id: booking.id,
      serviceId: booking.service.id,
      serviceTitle: booking.service.title,
      durationInMinutes: booking.service.durationInMinutes,
      startTimeIso: booking.startTime.toISOString(),
      endTimeIso: booking.endTime.toISOString(),
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      currency: booking.currency,
      priceSnapshot: booking.priceSnapshot,
      manageToken: booking.manageToken,
    });
  }

  // Merge standalone ClientNote entries if any exist without bookings
  for (const note of clientNotes) {
    if (!clientMap.has(note.contactKey)) {
      clientMap.set(note.contactKey, {
        contactKey: note.contactKey,
        displayName: note.displayName,
        phone: note.phone,
        email: note.email,
        totalBookings: 0,
        completedVisits: 0,
        cancelledCount: 0,
        noShowCount: 0,
        recordedSpendingLkr: 0,
        recordedSpendingUsd: 0,
        lastVisitMs: null,
        nextBooking: null,
        nextBookingMs: null,
        latestActivityMs: note.updatedAt.getTime(),
        bookings: [],
      });
    }
  }

  return Array.from(clientMap.values())
    .sort((a, b) => b.latestActivityMs - a.latestActivityMs)
    .map((acc) => {
      const note = notesByKey.get(acc.contactKey);
      return {
        contactKey: acc.contactKey,
        displayName: note?.displayName || acc.displayName,
        phone: note?.phone ?? acc.phone,
        email: note?.email ?? acc.email,
        whatsappOptIn: note?.whatsappOptIn ?? true,
        privateNotes: note?.privateNotes ?? null,
        totalBookings: acc.totalBookings,
        completedVisits: acc.completedVisits,
        cancelledCount: acc.cancelledCount,
        noShowCount: acc.noShowCount,
        isReturning: acc.totalBookings > 1,
        recordedSpendingLkr: Math.max(0, acc.recordedSpendingLkr),
        recordedSpendingUsd: Math.max(0, acc.recordedSpendingUsd),
        lastVisitIso:
          acc.lastVisitMs !== null
            ? new Date(acc.lastVisitMs).toISOString()
            : null,
        nextBooking: acc.nextBooking,
        bookings: acc.bookings,
      };
    });
}

export type AnonymizeClientResult = {
  found: boolean;
  anonymizedBookings: number;
  deletedNotes: number;
  bookingIds: string[];
  manageTokens: string[];
};

/**
 * Irreversibly scrubs client PII (name, phone, email, notes) across one provider's
 * bookings, CRM notes, and notification logs while retaining financial/accounting integrity.
 */
export async function anonymizeProviderClientData(params: {
  userId: string;
  contactKey: string;
}): Promise<AnonymizeClientResult> {
  const trimmedKey = params.contactKey.trim();
  if (!trimmedKey) {
    return {
      found: false,
      anonymizedBookings: 0,
      deletedNotes: 0,
      bookingIds: [],
      manageTokens: [],
    };
  }

  return prisma.$transaction(async (tx) => {
    const providerBookings = await tx.booking.findMany({
      where: { userId: params.userId },
      select: {
        id: true,
        manageToken: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
      },
    });

    const matchingBookings = providerBookings.filter(
      (booking) =>
        buildClientContactKey({
          clientPhone: booking.clientPhone,
          clientEmail: booking.clientEmail,
          clientName: booking.clientName,
        }) === trimmedKey
    );

    const existingNote = await tx.clientNote.findFirst({
      where: {
        userId: params.userId,
        contactKey: trimmedKey,
      },
      select: { id: true },
    });

    if (matchingBookings.length === 0 && !existingNote) {
      return {
        found: false,
        anonymizedBookings: 0,
        deletedNotes: 0,
        bookingIds: [],
        manageTokens: [],
      };
    }

    const bookingIds = matchingBookings.map((b) => b.id);
    const manageTokens = matchingBookings.map((b) => b.manageToken);

    let anonymizedBookings = 0;
    if (bookingIds.length > 0) {
      const updated = await tx.booking.updateMany({
        where: {
          id: { in: bookingIds },
          userId: params.userId,
        },
        data: {
          clientName: "Anonymized Client",
          clientPhone: null,
          clientEmail: null,
          clientNotes: null,
        },
      });
      anonymizedBookings = updated.count;

      await tx.notificationJob.updateMany({
        where: {
          userId: params.userId,
          bookingId: { in: bookingIds },
        },
        data: {
          recipient: "anonymized",
        },
      });
    }

    const deleted = await tx.clientNote.deleteMany({
      where: {
        userId: params.userId,
        contactKey: trimmedKey,
      },
    });

    return {
      found: true,
      anonymizedBookings,
      deletedNotes: deleted.count,
      bookingIds,
      manageTokens,
    };
  });
}
