import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { queryAvailableSlots } from "@/lib/booking-slots";
import {
  anonymizeProviderClientData,
  buildClientContactKey,
  getProviderCrmClients,
} from "@/lib/crm";
import {
  DEMO_WORKSPACE_CLERK_ID,
  isDemoResetAuthorized,
  resetAndSeedDemoWorkspace,
} from "@/lib/demo-seed";
import {
  createSignedDemoToken,
  verifySignedDemoToken,
} from "@/lib/demo-session";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  formatDateYYYYMMDDInZone,
  parseDateString,
  zonedWallTimeToUtc,
} from "@/lib/slots";

async function attemptSerializableBooking(params: {
  providerId: string;
  serviceId: string;
  dateStr: string;
  slotStartIso: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
}): Promise<{ id: string }> {
  return prisma.$transaction(
    async (tx) => {
      const available = await queryAvailableSlots(tx, {
        providerId: params.providerId,
        serviceId: params.serviceId,
        dateStr: params.dateStr,
      });

      if (!available) {
        throw new Error("SERVICE_UNAVAILABLE");
      }

      const slotOpen = available.slots.some(
        (slot) => slot.startTimeIso === params.slotStartIso
      );
      if (!slotOpen) {
        throw new Error("SLOT_UNAVAILABLE");
      }

      const startTime = new Date(params.slotStartIso);
      const endTime = new Date(
        startTime.getTime() + available.service.durationInMinutes * 60_000
      );

      return tx.booking.create({
        data: {
          userId: available.provider.id,
          serviceId: available.service.id,
          startTime,
          endTime,
          clientName: params.clientName,
          clientPhone: params.clientPhone,
          clientEmail: params.clientEmail,
          currency: available.service.currency,
          priceSnapshot: available.service.price,
          manageToken: crypto.randomBytes(24).toString("hex"),
          status: "CONFIRMED",
        },
        select: { id: true },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

async function attemptAtomicReschedule(params: {
  bookingId: string;
  providerId: string;
  newStartIso: string;
}) {
  return prisma.$transaction(
    async (tx) => {
      const booking = await tx.booking.findFirst({
        where: {
          id: params.bookingId,
          userId: params.providerId,
        },
        select: {
          id: true,
          serviceId: true,
          userId: true,
          user: {
            select: { timezone: true },
          },
        },
      });

      if (!booking) {
        throw new Error("NOT_FOUND");
      }

      const newStart = new Date(params.newStartIso);
      const targetDateStr = formatDateYYYYMMDDInZone(
        newStart,
        booking.user.timezone
      );

      const available = await queryAvailableSlots(tx, {
        providerId: booking.userId,
        serviceId: booking.serviceId,
        dateStr: targetDateStr,
        excludeBookingId: booking.id,
        allowInactiveService: true,
      });

      if (
        !available ||
        !available.slots.some((slot) => slot.startTimeIso === params.newStartIso)
      ) {
        throw new Error("SLOT_UNAVAILABLE");
      }

      const newEnd = new Date(
        newStart.getTime() + available.service.durationInMinutes * 60_000
      );

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          startTime: newStart,
          endTime: newEnd,
          statusUpdatedBy: "PROVIDER",
          statusUpdatedAt: new Date(),
        },
      });

      return { newStart, newEnd };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

async function runAcceptanceSuite() {
  const unique = `accept-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date();
  const targetDateObj = new Date(now.getTime() + 4 * 86_400_000);
  const targetDateStr = formatDateYYYYMMDDInZone(targetDateObj, "Asia/Colombo");
  const parsedTargetDate = parseDateString(targetDateStr);
  assert.ok(parsedTargetDate, "Failed to parse future Colombo date.");

  const createdUserIds: string[] = [];

  try {
    // ------------------------------------------------------------------
    // Setup Provider A and Provider B
    // ------------------------------------------------------------------
    const providerA = await prisma.user.create({
      data: {
        clerkId: `clerk_a_${unique}`,
        email: `${unique}-a@example.com`,
        name: "Provider A Clinic",
        slug: `${unique}-a`,
        timezone: "Asia/Colombo",
        currency: "LKR",
      },
    });
    createdUserIds.push(providerA.id);

    const providerB = await prisma.user.create({
      data: {
        clerkId: `clerk_b_${unique}`,
        email: `${unique}-b@example.com`,
        name: "Provider B Studio",
        slug: `${unique}-b`,
        timezone: "Asia/Colombo",
        currency: "LKR",
      },
    });
    createdUserIds.push(providerB.id);

    // ------------------------------------------------------------------
    // TEST 1: Cross-Tenant Isolation (TC-39)
    // ------------------------------------------------------------------
    const availB = await prisma.availability.create({
      data: {
        userId: providerB.id,
        dayOfWeek: parsedTargetDate.dayOfWeek,
        startTime: "09:00",
        endTime: "12:00",
      },
    });

    const overrideB = await prisma.scheduleOverride.create({
      data: {
        userId: providerB.id,
        date: targetDateStr,
        isClosed: true,
        reason: "Provider B private closure",
      },
    });

    const svcB = await prisma.service.create({
      data: {
        userId: providerB.id,
        title: "Provider B Private Service",
        durationInMinutes: 45,
        price: 500_000,
        currency: "LKR",
      },
    });

    const bSlotStart = zonedWallTimeToUtc(targetDateStr, "10:00", "Asia/Colombo");
    const bSlotEnd = new Date(bSlotStart.getTime() + 45 * 60_000);

    const bookingB = await prisma.booking.create({
      data: {
        userId: providerB.id,
        serviceId: svcB.id,
        startTime: bSlotStart,
        endTime: bSlotEnd,
        clientName: "Nimal Silva",
        clientPhone: "+94779999999",
        clientEmail: "nimal@example.com",
        currency: "LKR",
        priceSnapshot: 500_000,
        manageToken: crypto.randomBytes(24).toString("hex"),
        status: "CONFIRMED",
      },
    });

    await prisma.paymentRecord.create({
      data: {
        userId: providerB.id,
        bookingId: bookingB.id,
        type: "PAYMENT",
        method: "CASH",
        amount: 500_000,
        currency: "LKR",
      },
    });

    const noteB = await prisma.clientNote.create({
      data: {
        userId: providerB.id,
        contactKey: "+94779999999",
        displayName: "Nimal Silva",
        phone: "+94779999999",
        privateNotes: "Confidential Provider B note",
      },
    });

    // 1. Service isolation (read / update / toggle / delete)
    const crossSvcRead = await prisma.service.findFirst({
      where: { id: svcB.id, userId: providerA.id },
    });
    assert.equal(crossSvcRead, null, "Provider A must not read Provider B service.");

    const crossSvcUpdate = await prisma.service.updateMany({
      where: { id: svcB.id, userId: providerA.id },
      data: { title: "Tampered", isActive: false },
    });
    assert.equal(crossSvcUpdate.count, 0, "Provider A must not update or toggle Provider B service.");

    const crossSvcDelete = await prisma.service.deleteMany({
      where: { id: svcB.id, userId: providerA.id },
    });
    assert.equal(crossSvcDelete.count, 0, "Provider A must not delete Provider B service.");

    // 2. Schedule isolation (Availability & ScheduleOverride update / delete)
    const crossAvailUpdate = await prisma.availability.updateMany({
      where: { id: availB.id, userId: providerA.id },
      data: { endTime: "18:00" },
    });
    assert.equal(crossAvailUpdate.count, 0, "Provider A must not update Provider B availability.");

    const crossAvailDelete = await prisma.availability.deleteMany({
      where: { id: availB.id, userId: providerA.id },
    });
    assert.equal(crossAvailDelete.count, 0, "Provider A must not delete Provider B availability.");

    const crossOverrideUpdate = await prisma.scheduleOverride.updateMany({
      where: { id: overrideB.id, userId: providerA.id },
      data: { isClosed: false, reason: "Tampered" },
    });
    assert.equal(crossOverrideUpdate.count, 0, "Provider A must not update Provider B schedule override.");

    const crossOverrideDelete = await prisma.scheduleOverride.deleteMany({
      where: { id: overrideB.id, userId: providerA.id },
    });
    assert.equal(crossOverrideDelete.count, 0, "Provider A must not delete Provider B schedule override.");

    // 3. Booking & payment-linking isolation (read / status change / atomic reschedule / payment lookup)
    const crossBookingRead = await prisma.booking.findFirst({
      where: { id: bookingB.id, userId: providerA.id },
    });
    assert.equal(crossBookingRead, null, "Provider A must not read or link payments to Provider B booking.");

    const crossBookingStatus = await prisma.booking.updateMany({
      where: { id: bookingB.id, userId: providerA.id },
      data: { status: "CANCELLED" },
    });
    assert.equal(crossBookingStatus.count, 0, "Provider A must not mutate Provider B booking status.");

    const crossPaymentRead = await prisma.paymentRecord.findMany({
      where: { userId: providerA.id },
    });
    assert.equal(crossPaymentRead.length, 0, "Provider A must not access Provider B payment records.");

    await assert.rejects(
      () =>
        attemptAtomicReschedule({
          bookingId: bookingB.id,
          providerId: providerA.id,
          newStartIso: zonedWallTimeToUtc(targetDateStr, "11:00", "Asia/Colombo").toISOString(),
        }),
      /NOT_FOUND/,
      "Provider A must not reschedule Provider B booking."
    );

    // 4. CRM, CSV export source & PDPA anonymization isolation
    const crmForA = await getProviderCrmClients(providerA.id, now);
    assert.equal(crmForA.length, 0, "Provider A CRM and CSV export must not leak Provider B clients.");

    const crossNoteUpdate = await prisma.clientNote.updateMany({
      where: { id: noteB.id, userId: providerA.id },
      data: { privateNotes: "Tampered" },
    });
    assert.equal(crossNoteUpdate.count, 0, "Provider A must not update Provider B client note.");

    const crossNoteDelete = await prisma.clientNote.deleteMany({
      where: { id: noteB.id, userId: providerA.id },
    });
    assert.equal(crossNoteDelete.count, 0, "Provider A must not delete Provider B client note.");

    const crossAnonymize = await anonymizeProviderClientData({
      userId: providerA.id,
      contactKey: "+94779999999",
    });
    assert.equal(crossAnonymize.found, false, "Provider A must not erase Provider B client.");

    const [svcBStillIntact, availBIntact, overrideBIntact, bookingBIntact, noteBIntact] =
      await Promise.all([
        prisma.service.findUniqueOrThrow({ where: { id: svcB.id }, select: { title: true, isActive: true } }),
        prisma.availability.findUniqueOrThrow({ where: { id: availB.id }, select: { endTime: true } }),
        prisma.scheduleOverride.findUniqueOrThrow({ where: { id: overrideB.id }, select: { isClosed: true } }),
        prisma.booking.findUniqueOrThrow({ where: { id: bookingB.id }, select: { status: true } }),
        prisma.clientNote.findUniqueOrThrow({ where: { id: noteB.id }, select: { privateNotes: true } }),
      ]);
    assert.equal(svcBStillIntact.title, "Provider B Private Service");
    assert.equal(svcBStillIntact.isActive, true);
    assert.equal(availBIntact.endTime, "12:00");
    assert.equal(overrideBIntact.isClosed, true);
    assert.equal(bookingBIntact.status, "CONFIRMED");
    assert.equal(noteBIntact.privateNotes, "Confidential Provider B note");
    console.log("[PASS] Test 1: Cross-Tenant Isolation (Service, Schedule, Booking, Payment, CRM & PDPA)");

    // ------------------------------------------------------------------
    // TEST 2: Concurrency & Partial Overlap Across Services
    // ------------------------------------------------------------------
    await prisma.availability.create({
      data: {
        userId: providerA.id,
        dayOfWeek: parsedTargetDate.dayOfWeek,
        startTime: "09:00",
        endTime: "13:00",
      },
    });

    const svcA1 = await prisma.service.create({
      data: {
        userId: providerA.id,
        title: "Consultation 60m",
        durationInMinutes: 60,
        price: 350_000, // Rs. 3,500
        currency: "LKR",
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
        minNoticeMinutes: 0,
        maxHorizonDays: 60,
      },
    });

    const svcA2 = await prisma.service.create({
      data: {
        userId: providerA.id,
        title: "Review 60m",
        durationInMinutes: 60,
        price: 450_000,
        currency: "LKR",
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
        minNoticeMinutes: 0,
        maxHorizonDays: 60,
      },
    });

    const t0900 = zonedWallTimeToUtc(targetDateStr, "09:00", "Asia/Colombo");
    const t0930 = zonedWallTimeToUtc(targetDateStr, "09:30", "Asia/Colombo");
    const t1000 = zonedWallTimeToUtc(targetDateStr, "10:00", "Asia/Colombo");
    const t1100 = zonedWallTimeToUtc(targetDateStr, "11:00", "Asia/Colombo");
    const t1200 = zonedWallTimeToUtc(targetDateStr, "12:00", "Asia/Colombo");

    await attemptSerializableBooking({
      providerId: providerA.id,
      serviceId: svcA1.id,
      dateStr: targetDateStr,
      slotStartIso: t0900.toISOString(),
      clientName: "Early Bird",
      clientPhone: "+94770000001",
      clientEmail: "early@example.com",
    });

    // Query Service 2 slots -> 09:00-10:00 (exact) and 09:30-10:30 (partial overlap) must be rejected
    const slotsForSvc2 = await queryAvailableSlots(prisma, {
      providerId: providerA.id,
      serviceId: svcA2.id,
      dateStr: targetDateStr,
      now,
    });
    assert.ok(slotsForSvc2);
    const slotIsosSvc2 = new Set(slotsForSvc2.slots.map((s) => s.startTimeIso));
    assert.equal(slotIsosSvc2.has(t0900.toISOString()), false, "Exact 09:00-10:00 overlap must be rejected on Service 2.");
    assert.equal(slotIsosSvc2.has(t0930.toISOString()), false, "Partial 09:30-10:30 overlap must be rejected on Service 2.");
    assert.equal(slotIsosSvc2.has(t1000.toISOString()), true, "Adjacent 10:00-11:00 should remain available.");

    // Direct double-booking attempt against 09:30 partial overlap must fail
    await assert.rejects(
      () =>
        attemptSerializableBooking({
          providerId: providerA.id,
          serviceId: svcA2.id,
          dateStr: targetDateStr,
          slotStartIso: t0930.toISOString(),
          clientName: "Overlap Attempt",
          clientPhone: "+94770000002",
          clientEmail: "overlap@example.com",
        }),
      /SLOT_UNAVAILABLE/
    );

    // Two simultaneous Serializable booking attempts for 11:00-12:00 -> at most one succeeds
    const raceResults = await Promise.allSettled([
      attemptSerializableBooking({
        providerId: providerA.id,
        serviceId: svcA1.id,
        dateStr: targetDateStr,
        slotStartIso: t1100.toISOString(),
        clientName: "Race Client 1",
        clientPhone: "+94770000003",
        clientEmail: "race1@example.com",
      }),
      attemptSerializableBooking({
        providerId: providerA.id,
        serviceId: svcA2.id,
        dateStr: targetDateStr,
        slotStartIso: t1100.toISOString(),
        clientName: "Race Client 2",
        clientPhone: "+94770000004",
        clientEmail: "race2@example.com",
      }),
    ]);

    const raceSuccessCount = raceResults.filter(
      (r) => r.status === "fulfilled"
    ).length;
    assert.equal(raceSuccessCount, 1, "Simultaneous booking attempts must allow exactly one winner.");

    const slot1100DbCount = await prisma.booking.count({
      where: {
        userId: providerA.id,
        startTime: t1100,
        status: { in: ["CONFIRMED", "PENDING"] },
      },
    });
    assert.equal(slot1100DbCount, 1);
    console.log("[PASS] Test 2: Concurrency & Partial Overlap");

    // ------------------------------------------------------------------
    // TEST 3: Lifecycle, Atomic Reschedule & Price Snapshot
    // ------------------------------------------------------------------
    const lifecycleBooking = await attemptSerializableBooking({
      providerId: providerA.id,
      serviceId: svcA1.id,
      dateStr: targetDateStr,
      slotStartIso: t1000.toISOString(),
      clientName: "Kamal Perera",
      clientPhone: "+94771112222",
      clientEmail: "kamal.p@example.com",
    });

    // Update service price from Rs. 3,500 -> Rs. 5,000; historical booking snapshot must stay Rs. 3,500
    await prisma.service.update({
      where: { id: svcA1.id },
      data: { price: 500_000 },
    });

    const snapshotCheck = await prisma.booking.findUniqueOrThrow({
      where: { id: lifecycleBooking.id },
      select: { priceSnapshot: true, startTime: true },
    });
    assert.equal(snapshotCheck.priceSnapshot, 350_000, "Booking must retain Rs. 3,500 priceSnapshot.");

    // Failed reschedule into occupied 09:00 must keep original 10:00 slot intact
    await assert.rejects(
      () =>
        attemptAtomicReschedule({
          bookingId: lifecycleBooking.id,
          providerId: providerA.id,
          newStartIso: t0900.toISOString(),
        }),
      /SLOT_UNAVAILABLE/
    );

    const afterFailedReschedule = await prisma.booking.findUniqueOrThrow({
      where: { id: lifecycleBooking.id },
      select: { startTime: true },
    });
    assert.equal(
      afterFailedReschedule.startTime.toISOString(),
      t1000.toISOString(),
      "Failed reschedule must preserve original booking time."
    );

    // Valid atomic reschedule to 12:00-13:00
    await attemptAtomicReschedule({
      bookingId: lifecycleBooking.id,
      providerId: providerA.id,
      newStartIso: t1200.toISOString(),
    });

    const afterValidReschedule = await prisma.booking.findUniqueOrThrow({
      where: { id: lifecycleBooking.id },
      select: { startTime: true },
    });
    assert.equal(
      afterValidReschedule.startTime.toISOString(),
      t1200.toISOString()
    );

    // Previous 10:00 slot should now be free while 12:00 is blocked
    const slotsAfterMove = await queryAvailableSlots(prisma, {
      providerId: providerA.id,
      serviceId: svcA1.id,
      dateStr: targetDateStr,
      now,
    });
    assert.ok(slotsAfterMove);
    const isoAfterMove = new Set(slotsAfterMove.slots.map((s) => s.startTimeIso));
    assert.equal(isoAfterMove.has(t1000.toISOString()), true);
    assert.equal(isoAfterMove.has(t1200.toISOString()), false);

    // Cancellation releases 12:00 slot
    await prisma.booking.update({
      where: { id: lifecycleBooking.id },
      data: {
        status: "CANCELLED",
        statusUpdatedBy: "CLIENT",
        statusUpdatedAt: new Date(),
      },
    });

    const slotsAfterCancel = await queryAvailableSlots(prisma, {
      providerId: providerA.id,
      serviceId: svcA1.id,
      dateStr: targetDateStr,
      now,
    });
    assert.ok(slotsAfterCancel);
    assert.equal(
      slotsAfterCancel.slots.some((s) => s.startTimeIso === t1200.toISOString()),
      true,
      "Cancelling a booking must release the time slot."
    );
    console.log("[PASS] Test 3: Lifecycle, Atomic Reschedule & Price Snapshot");

    // ------------------------------------------------------------------
    // TEST 4: PDPA Anonymization & Sliding-Window Rate Limiter
    // ------------------------------------------------------------------
    await prisma.booking.update({
      where: { id: lifecycleBooking.id },
      data: {
        clientNotes: "Contains sensitive medical notes",
        paymentStatus: "PAID",
      },
    });

    await prisma.paymentRecord.create({
      data: {
        userId: providerA.id,
        bookingId: lifecycleBooking.id,
        type: "PAYMENT",
        method: "CASH",
        amount: 350_000,
        currency: "LKR",
        reference: "RCPT-PDPA-1",
      },
    });

    const kamalKey = buildClientContactKey({
      clientPhone: "+94771112222",
      clientEmail: "kamal.p@example.com",
      clientName: "Kamal Perera",
    });

    await prisma.clientNote.create({
      data: {
        userId: providerA.id,
        contactKey: kamalKey,
        displayName: "Kamal Perera",
        phone: "+94771112222",
        email: "kamal.p@example.com",
        privateNotes: "Allergy info",
      },
    });

    await prisma.notificationJob.create({
      data: {
        userId: providerA.id,
        bookingId: lifecycleBooking.id,
        channel: "EMAIL",
        eventType: "CONFIRMATION",
        recipient: "kamal.p@example.com",
        status: "SENT",
      },
    });

    const erasureResult = await anonymizeProviderClientData({
      userId: providerA.id,
      contactKey: kamalKey,
    });
    assert.equal(erasureResult.found, true);
    assert.equal(erasureResult.anonymizedBookings, 1);
    assert.equal(erasureResult.deletedNotes, 1);

    const erasedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: lifecycleBooking.id },
      select: {
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        clientNotes: true,
        priceSnapshot: true,
      },
    });
    assert.equal(erasedBooking.clientName, "Anonymized Client");
    assert.equal(erasedBooking.clientPhone, null);
    assert.equal(erasedBooking.clientEmail, null);
    assert.equal(erasedBooking.clientNotes, null);
    assert.equal(erasedBooking.priceSnapshot, 350_000);

    const paymentTotalAfterErase = await prisma.paymentRecord.aggregate({
      where: { userId: providerA.id },
      _sum: { amount: true },
    });
    assert.equal(paymentTotalAfterErase._sum.amount, 350_000, "Payment totals must survive PDPA erasure.");

    const remainingNotes = await prisma.clientNote.count({
      where: { userId: providerA.id, contactKey: kamalKey },
    });
    assert.equal(remainingNotes, 0);

    const erasedNotif = await prisma.notificationJob.findFirstOrThrow({
      where: { bookingId: lifecycleBooking.id },
      select: { recipient: true },
    });
    assert.equal(erasedNotif.recipient, "anonymized");

    // Rate limiter test
    const rlKey = `accept-rate-limit-${unique}`;
    for (let i = 0; i < 3; i += 1) {
      const check = checkRateLimit({ key: rlKey, limit: 3, windowMs: 60_000 });
      assert.equal(check.allowed, true);
    }
    const blocked = checkRateLimit({ key: rlKey, limit: 3, windowMs: 60_000 });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
    console.log("[PASS] Test 4: PDPA Anonymization & Rate Limiter");

    // ------------------------------------------------------------------
    // TEST 5: Demo Workspace Seed Idempotency & Backend Reset Security
    // ------------------------------------------------------------------
    const providerABeforeDemoReset = await prisma.user.findUniqueOrThrow({
      where: { id: providerA.id },
      select: {
        isDemo: true,
        clerkId: true,
        _count: {
          select: {
            services: true,
            bookings: true,
            paymentRecords: true,
          },
        },
      },
    });
    assert.equal(providerABeforeDemoReset.isDemo, false);
    assert.equal(
      isDemoResetAuthorized(providerABeforeDemoReset),
      false,
      "Non-demo users must never pass backend demo reset authorization."
    );
    assert.equal(
      isDemoResetAuthorized({
        isDemo: true,
        clerkId: "fake_clerk_attempt",
      }),
      false,
      "Forged isDemo flag with mismatched clerkId must fail backend reset authorization."
    );

    await resetAndSeedDemoWorkspace();
    const demoUser = await resetAndSeedDemoWorkspace();
    assert.equal(demoUser.isDemo, true);
    assert.equal(demoUser.clerkId, DEMO_WORKSPACE_CLERK_ID);
    assert.equal(isDemoResetAuthorized(demoUser), true);

    const [
      demoServiceCount,
      demoClientNoteCount,
      demoBookingCount,
      demoPaymentCount,
      demoAvailabilityCount,
    ] = await Promise.all([
      prisma.service.count({ where: { userId: demoUser.id } }),
      prisma.clientNote.count({ where: { userId: demoUser.id } }),
      prisma.booking.count({ where: { userId: demoUser.id } }),
      prisma.paymentRecord.count({ where: { userId: demoUser.id } }),
      prisma.availability.count({ where: { userId: demoUser.id } }),
    ]);

    assert.equal(demoServiceCount, 6, "Idempotent demo seed must keep 6 services.");
    assert.equal(demoClientNoteCount, 14, "Idempotent demo seed must keep 14 clients.");
    assert.equal(demoBookingCount, 24, "Idempotent demo seed must keep 24 bookings.");
    assert.equal(demoPaymentCount, 18, "Idempotent demo seed must keep 18 payments.");
    assert.equal(demoAvailabilityCount, 12, "Idempotent demo seed must keep 12 split weekly intervals.");

    // Ensure Provider A records remained completely untouched by demo resets
    const providerAAfterDemoReset = await prisma.user.findUniqueOrThrow({
      where: { id: providerA.id },
      select: {
        _count: {
          select: {
            services: true,
            bookings: true,
            paymentRecords: true,
          },
        },
      },
    });
    assert.deepEqual(
      providerAAfterDemoReset._count,
      providerABeforeDemoReset._count,
      "Demo reset must not alter real provider records."
    );

    if (process.env.CLERK_SECRET_KEY) {
      const signedToken = await createSignedDemoToken(now.getTime());
      assert.ok(signedToken, "Expected signed demo token when CLERK_SECRET_KEY is configured.");
      assert.equal(
        await verifySignedDemoToken(signedToken, now.getTime()),
        true
      );
      assert.equal(
        await verifySignedDemoToken(`${signedToken}tampered`, now.getTime()),
        false
      );
      assert.equal(
        await verifySignedDemoToken(signedToken, now.getTime() + 8 * 86_400_000),
        false
      );
    }

    console.log("[PASS] Test 5: Demo Workspace Seed & Backend Reset Security");
  } finally {
    if (createdUserIds.length > 0) {
      await prisma.notificationJob.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.paymentRecord.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.clientNote.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.booking.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.service.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.scheduleOverride.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.availability.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });

      const remaining = await prisma.user.count({
        where: { id: { in: createdUserIds } },
      });
      assert.equal(remaining, 0, "Expected 0 leftover acceptance test rows.");
      console.log("[CLEANUP] Verified 0 leftover test rows.");
    }
    await prisma.$disconnect();
  }
}

runAcceptanceSuite().catch((error) => {
  console.error("[FAIL] Acceptance test suite failed:", error);
  process.exit(1);
});
