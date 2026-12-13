import { buildClientContactKey } from "@/lib/crm";
import { prisma } from "@/lib/prisma";
import {
  formatDateYYYYMMDDInZone,
  zonedWallTimeToUtc,
} from "@/lib/slots";

export const DEMO_WORKSPACE_CLERK_ID = "demo_workspace_clientflow";
export const DEMO_WORKSPACE_EMAIL = "demo@clientflow.app";
export const DEMO_WORKSPACE_SLUG = "studio-aura-colombo";
export const DEMO_WORKSPACE_NAME = "Studio Aura — Colombo";

/**
 * Pure backend authorization guard verifying a user belongs strictly to the
 * designated Demo Workspace before permitting demo reset operations.
 */
export function isDemoResetAuthorized(user: {
  isDemo: boolean;
  clerkId: string;
}): boolean {
  return Boolean(user.isDemo) && user.clerkId === DEMO_WORKSPACE_CLERK_ID;
}

type SeedClientSpec = {
  name: string;
  phone: string;
  email: string;
  whatsappOptIn: boolean;
  privateNotes: string;
};

const DEMO_CLIENTS: readonly SeedClientSpec[] = [
  {
    name: "Nethmi Jayawardena",
    phone: "+94772345610",
    email: "nethmi.j@example.com",
    whatsappOptIn: true,
    privateNotes: "Prefers ammonia-free botanical gloss and warm espresso tea on arrival.",
  },
  {
    name: "Kavinda Senanayake",
    phone: "+94714458920",
    email: "kavinda.s@example.com",
    whatsappOptIn: true,
    privateNotes: "Executive wardrobe client — prefers crisp minimalist tailoring palettes.",
  },
  {
    name: "Tharushi Perera",
    phone: "+94768912340",
    email: "tharushi.p@example.com",
    whatsappOptIn: true,
    privateNotes: "2027 Kandyan bridal party — sensitive skin, use fragrance-free primer.",
  },
  {
    name: "Dinesh Wijeratne",
    phone: "+94779123451",
    email: "dinesh.w@example.com",
    whatsappOptIn: true,
    privateNotes: "Prefers early morning slots before 10:30 AM.",
  },
  {
    name: "Amaya Fernando",
    phone: "+94773456782",
    email: "amaya.f@example.com",
    whatsappOptIn: true,
    privateNotes: "Regular keratin treatment every 10 weeks.",
  },
  {
    name: "Rohan De Silva",
    phone: "+94715567893",
    email: "rohan.ds@example.com",
    whatsappOptIn: false,
    privateNotes: "Email confirmations preferred over WhatsApp.",
  },
  {
    name: "Shenali Wickramasinghe",
    phone: "+94778899004",
    email: "shenali.w@example.com",
    whatsappOptIn: true,
    privateNotes: "Soft waves blowout for corporate media appearances.",
  },
  {
    name: "Hannah Alwis",
    phone: "+94762233445",
    email: "hannah.alwis@example.com",
    whatsappOptIn: true,
    privateNotes: "Allergic to lavender essential oil; use argan serum instead.",
  },
  {
    name: "Malith Karunaratne",
    phone: "+94774455667",
    email: "malith.k@example.com",
    whatsappOptIn: true,
    privateNotes: "Remote video style consults from Kandy.",
  },
  {
    name: "Dilini Rajapaksa",
    phone: "+94716677889",
    email: "dilini.r@example.com",
    whatsappOptIn: true,
    privateNotes: "Prefers afternoon slots after 2:30 PM; pays via bank transfer.",
  },
  {
    name: "Jason Gunasekara",
    phone: "+94775544332",
    email: "jason.g@example.com",
    whatsappOptIn: true,
    privateNotes: "Groom styling + beard grooming package inquiry.",
  },
  {
    name: "Maya Samarasinghe",
    phone: "+94769988771",
    email: "maya.s@example.com",
    whatsappOptIn: true,
    privateNotes: "Bridal trial client — gold-undertone palette notes saved.",
  },
  {
    name: "Anuki Ratnayake",
    phone: "+94771122990",
    email: "anuki.r@example.com",
    whatsappOptIn: true,
    privateNotes: "Referred by Nethmi Jayawardena.",
  },
  {
    name: "Liam Ratwatte",
    phone: "+94718877665",
    email: "liam.r@example.com",
    whatsappOptIn: false,
    privateNotes: "Prefers express 30-min finish before weekend travel.",
  },
];

function shiftDateKey(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

/**
 * Ensures future/past working-day offsets avoid Sunday (day 0) cleanly so
 * seeded calendar events align with Mon-Sat salon hours.
 */
function findWorkingDayOffset(
  baseDateStr: string,
  targetDelta: number
): string {
  let candidate = shiftDateKey(baseDateStr, targetDelta);
  if (getDayOfWeek(candidate) === 0) {
    candidate = shiftDateKey(candidate, targetDelta >= 0 ? 1 : -1);
  }
  return candidate;
}

export async function resetAndSeedDemoWorkspace() {
  const now = new Date();
  const timezone = "Asia/Colombo";
  const todayStr = formatDateYYYYMMDDInZone(now, timezone);

  // Release demo@clientflow.app if previously held by the legacy public seed row
  const legacyOwner = await prisma.user.findUnique({
    where: { email: DEMO_WORKSPACE_EMAIL },
    select: { id: true, clerkId: true },
  });
  if (
    legacyOwner &&
    legacyOwner.clerkId === "seed_clerk_demo_user"
  ) {
    await prisma.user.update({
      where: { id: legacyOwner.id },
      data: { email: "sarah@clientflow.app" },
    });
  }

  const demoUser = await prisma.user.upsert({
    where: { clerkId: DEMO_WORKSPACE_CLERK_ID },
    update: {
      email: DEMO_WORKSPACE_EMAIL,
      name: DEMO_WORKSPACE_NAME,
      slug: DEMO_WORKSPACE_SLUG,
      timezone,
      currency: "LKR",
      phone: "+94770001122",
      bio: "Premier hair styling, bridal studio & executive image consultancy in Colombo 07. Walk-ins, WhatsApp inquiries & online bookings welcome.",
      businessAddress: "42 Horton Place, Colombo 07",
      mapUrl: "https://maps.google.com/?q=42+Horton+Place+Colombo+07",
      cancellationNoticeHours: 24,
      isDemo: true,
    },
    create: {
      clerkId: DEMO_WORKSPACE_CLERK_ID,
      email: DEMO_WORKSPACE_EMAIL,
      name: DEMO_WORKSPACE_NAME,
      slug: DEMO_WORKSPACE_SLUG,
      timezone,
      currency: "LKR",
      phone: "+94770001122",
      bio: "Premier hair styling, bridal studio & executive image consultancy in Colombo 07. Walk-ins, WhatsApp inquiries & online bookings welcome.",
      businessAddress: "42 Horton Place, Colombo 07",
      mapUrl: "https://maps.google.com/?q=42+Horton+Place+Colombo+07",
      cancellationNoticeHours: 24,
      isDemo: true,
    },
    select: {
      id: true,
      clerkId: true,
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
      isDemo: true,
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.notificationJob.deleteMany({ where: { userId: demoUser.id } });
    await tx.paymentRecord.deleteMany({ where: { userId: demoUser.id } });
    await tx.booking.deleteMany({ where: { userId: demoUser.id } });
    await tx.clientNote.deleteMany({ where: { userId: demoUser.id } });
    await tx.scheduleOverride.deleteMany({ where: { userId: demoUser.id } });
    await tx.availability.deleteMany({ where: { userId: demoUser.id } });
    await tx.service.deleteMany({ where: { userId: demoUser.id } });

    // 1. 6 Realistic Services
    const serviceSpecs = [
      {
        title: "Signature Hair Styling & Consultation",
        description:
          "Tailored haircut, scalp assessment, and salon styling finish crafted for your face shape and daily routine.",
        durationInMinutes: 60,
        price: 450_000, // Rs. 4,500
        locationType: "IN_PERSON",
        locationDetails: "42 Horton Place, Colombo 07 — Studio Chair 1",
        paymentPolicy: "PAY_LATER" as const,
        depositAmount: 0,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 10,
      },
      {
        title: "Bridal & Event Makeup Trial",
        description:
          "Comprehensive bridal look trial with shade matching, long-wear skin prep, and veil/hair pinning preview.",
        durationInMinutes: 90,
        price: 1_250_000, // Rs. 12,500
        locationType: "IN_PERSON",
        locationDetails: "Private Bridal Suite, Studio Aura",
        paymentPolicy: "DEPOSIT_REQUIRED" as const,
        depositAmount: 300_000, // Rs. 3,000 deposit
        bufferBeforeMinutes: 15,
        bufferAfterMinutes: 15,
      },
      {
        title: "Executive Image & Wardrobe Consultation",
        description:
          "Focused personal branding and wardrobe audit for leadership transitions, media appearances, or travel capsules.",
        durationInMinutes: 45,
        price: 600_000, // Rs. 6,000
        locationType: "ONLINE",
        locationDetails: "Google Meet or Colombo 07 studio on request",
        paymentPolicy: "PAY_LATER" as const,
        depositAmount: 0,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 10,
      },
      {
        title: "Keratin & Scalp Revitalizing Treatment",
        description:
          "Deep smoothing keratin infusion paired with hydrating botanical scalp therapy for humidity resilience.",
        durationInMinutes: 75,
        price: 950_000, // Rs. 9,500
        locationType: "IN_PERSON",
        locationDetails: "Treatment Room B, Studio Aura",
        paymentPolicy: "DEPOSIT_REQUIRED" as const,
        depositAmount: 250_000, // Rs. 2,500 deposit
        bufferBeforeMinutes: 10,
        bufferAfterMinutes: 15,
      },
      {
        title: "Express Blowout & Finish",
        description:
          "Polished wash, round-brush volume blowout, and humidity-shield gloss ideal before events.",
        durationInMinutes: 30,
        price: 280_000, // Rs. 2,800
        locationType: "IN_PERSON",
        locationDetails: "Main Styling Floor",
        paymentPolicy: "PAY_LATER" as const,
        depositAmount: 0,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 5,
      },
      {
        title: "15-Min Complimentary Style Discovery",
        description:
          "Quick introductory audio/WhatsApp consult to select the ideal hair, bridal, or image package.",
        durationInMinutes: 15,
        price: 0,
        locationType: "PHONE",
        locationDetails: "WhatsApp Call (+94 77 000 1122)",
        paymentPolicy: "PAY_LATER" as const,
        depositAmount: 0,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
      },
    ];

    const createdServices = await tx.service.createManyAndReturn({
      data: serviceSpecs.map((spec) => ({
        userId: demoUser.id,
        title: spec.title,
        description: spec.description,
        durationInMinutes: spec.durationInMinutes,
        price: spec.price,
        currency: "LKR",
        locationType: spec.locationType,
        locationDetails: spec.locationDetails,
        paymentPolicy: spec.paymentPolicy,
        depositAmount: spec.depositAmount,
        bufferBeforeMinutes: spec.bufferBeforeMinutes,
        bufferAfterMinutes: spec.bufferAfterMinutes,
        minNoticeMinutes: 60,
        maxHorizonDays: 60,
        isActive: true,
      })),
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        depositAmount: true,
      },
    });

    // 2. 7-Day Weekly Availability (Mon-Sat split morning/afternoon with 13:00-14:00 break, Sun closed)
    const weeklyIntervals: Array<{
      userId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
    }> = [];
    for (const dayOfWeek of [1, 2, 3, 4, 5, 6]) {
      weeklyIntervals.push(
        { userId: demoUser.id, dayOfWeek, startTime: "09:00", endTime: "13:00" },
        { userId: demoUser.id, dayOfWeek, startTime: "14:00", endTime: "18:30" }
      );
    }
    await tx.availability.createMany({ data: weeklyIntervals });

    // Future schedule override sample (staff showcase closure 14 days ahead)
    await tx.scheduleOverride.create({
      data: {
        userId: demoUser.id,
        date: findWorkingDayOffset(todayStr, 14),
        isClosed: true,
        reason: "Studio Maintenance & Poya Holiday",
      },
    });

    // 3. 14 Fictional Clients + ClientNote entries
    await tx.clientNote.createMany({
      data: DEMO_CLIENTS.map((c) => ({
        userId: demoUser.id,
        contactKey: buildClientContactKey({
          clientPhone: c.phone,
          clientEmail: c.email,
          clientName: c.name,
        }),
        displayName: c.name,
        phone: c.phone,
        email: c.email,
        whatsappOptIn: c.whatsappOptIn,
        privateNotes: c.privateNotes,
      })),
    });

    // 4. 24 Bookings across history, today, upcoming, cancelled/no-show
    type BookingSeedPlan = {
      dateStr: string;
      hhmm: string;
      clientIndex: number;
      serviceIndex: number;
      status: "CONFIRMED" | "PENDING" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
      source: "PUBLIC_LINK" | "MANUAL_PHONE" | "WHATSAPP" | "WALK_IN";
      paymentPlan:
        | "FULL_CASH"
        | "FULL_BANK"
        | "DEPOSIT_ONLINE"
        | "DEPOSIT_BANK"
        | "REFUNDED"
        | "UNPAID";
      notes?: string;
    };

    const dMinus = (n: number) => findWorkingDayOffset(todayStr, -n);
    const dPlus = (n: number) => findWorkingDayOffset(todayStr, n);

    const bookingPlans: BookingSeedPlan[] = [
      // 8 Completed past bookings (over last 21 days)
      { dateStr: dMinus(19), hhmm: "09:30", clientIndex: 0, serviceIndex: 0, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_CASH" },
      { dateStr: dMinus(16), hhmm: "11:00", clientIndex: 1, serviceIndex: 2, status: "COMPLETED", source: "WHATSAPP", paymentPlan: "FULL_BANK" },
      { dateStr: dMinus(12), hhmm: "14:30", clientIndex: 4, serviceIndex: 3, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_BANK" },
      { dateStr: dMinus(9), hhmm: "10:00", clientIndex: 6, serviceIndex: 4, status: "COMPLETED", source: "WALK_IN", paymentPlan: "FULL_CASH" },
      { dateStr: dMinus(7), hhmm: "15:00", clientIndex: 2, serviceIndex: 1, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_BANK" },
      { dateStr: dMinus(5), hhmm: "09:30", clientIndex: 3, serviceIndex: 0, status: "COMPLETED", source: "MANUAL_PHONE", paymentPlan: "FULL_CASH" },
      { dateStr: dMinus(3), hhmm: "16:00", clientIndex: 7, serviceIndex: 4, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_CASH" },
      { dateStr: dMinus(1), hhmm: "10:30", clientIndex: 8, serviceIndex: 2, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_BANK" },

      // 2 Additional historical completed bookings for returning client history
      { dateStr: dMinus(21), hhmm: "14:30", clientIndex: 0, serviceIndex: 4, status: "COMPLETED", source: "WHATSAPP", paymentPlan: "FULL_CASH" },
      { dateStr: dMinus(14), hhmm: "09:30", clientIndex: 4, serviceIndex: 0, status: "COMPLETED", source: "PUBLIC_LINK", paymentPlan: "FULL_BANK" },

      // 3 Today's appointments (shown in Overview Today's Appointments)
      {
        dateStr: todayStr,
        hhmm: "10:00",
        clientIndex: 11,
        serviceIndex: 1,
        status: "CONFIRMED",
        source: "PUBLIC_LINK",
        paymentPlan: "DEPOSIT_ONLINE",
        notes: "Bringing bridal saree swatch for eye & lip tone match.",
      },
      {
        dateStr: todayStr,
        hhmm: "14:30",
        clientIndex: 0,
        serviceIndex: 0,
        status: "CONFIRMED",
        source: "WHATSAPP",
        paymentPlan: "FULL_BANK",
        notes: "Trim + glossy toning refresh.",
      },
      {
        dateStr: todayStr,
        hhmm: "16:30",
        clientIndex: 13,
        serviceIndex: 4,
        status: "PENDING",
        source: "WALK_IN",
        paymentPlan: "UNPAID",
      },

      // 7 Upcoming bookings across the next 10 days
      { dateStr: dPlus(1), hhmm: "09:30", clientIndex: 9, serviceIndex: 3, status: "CONFIRMED", source: "PUBLIC_LINK", paymentPlan: "DEPOSIT_BANK" },
      { dateStr: dPlus(2), hhmm: "11:00", clientIndex: 10, serviceIndex: 0, status: "CONFIRMED", source: "WHATSAPP", paymentPlan: "UNPAID" },
      { dateStr: dPlus(3), hhmm: "15:00", clientIndex: 4, serviceIndex: 3, status: "CONFIRMED", source: "PUBLIC_LINK", paymentPlan: "DEPOSIT_ONLINE" },
      { dateStr: dPlus(4), hhmm: "10:30", clientIndex: 1, serviceIndex: 2, status: "PENDING", source: "MANUAL_PHONE", paymentPlan: "UNPAID" },
      { dateStr: dPlus(6), hhmm: "14:30", clientIndex: 12, serviceIndex: 0, status: "CONFIRMED", source: "PUBLIC_LINK", paymentPlan: "FULL_BANK" },
      { dateStr: dPlus(8), hhmm: "09:30", clientIndex: 2, serviceIndex: 1, status: "CONFIRMED", source: "PUBLIC_LINK", paymentPlan: "DEPOSIT_BANK" },
      { dateStr: dPlus(10), hhmm: "16:00", clientIndex: 5, serviceIndex: 5, status: "PENDING", source: "PUBLIC_LINK", paymentPlan: "UNPAID" },

      // 4 Cancelled / No-show bookings (18 linked ledger records total across seed)
      { dateStr: dMinus(11), hhmm: "16:00", clientIndex: 6, serviceIndex: 0, status: "CANCELLED", source: "PUBLIC_LINK", paymentPlan: "REFUNDED" },
      { dateStr: dMinus(6), hhmm: "11:30", clientIndex: 10, serviceIndex: 4, status: "NO_SHOW", source: "WALK_IN", paymentPlan: "UNPAID" },
      { dateStr: dMinus(2), hhmm: "15:00", clientIndex: 3, serviceIndex: 3, status: "CANCELLED", source: "WHATSAPP", paymentPlan: "UNPAID" },
      { dateStr: dPlus(5), hhmm: "11:30", clientIndex: 7, serviceIndex: 4, status: "CANCELLED", source: "PUBLIC_LINK", paymentPlan: "UNPAID" },
    ];

    const bookingRowsInput = bookingPlans.map((plan) => {
      const client = DEMO_CLIENTS[plan.clientIndex];
      const svc = createdServices[plan.serviceIndex];
      const startTime = zonedWallTimeToUtc(plan.dateStr, plan.hhmm, timezone);
      const endTime = addMinutes(startTime, svc.durationInMinutes);
      const paymentStatus:
        | "PAID"
        | "DEPOSIT_PAID"
        | "REFUNDED"
        | "UNPAID" =
        plan.paymentPlan === "FULL_CASH" || plan.paymentPlan === "FULL_BANK"
          ? "PAID"
          : plan.paymentPlan === "DEPOSIT_ONLINE" ||
              plan.paymentPlan === "DEPOSIT_BANK"
            ? "DEPOSIT_PAID"
            : plan.paymentPlan === "REFUNDED"
              ? "REFUNDED"
              : "UNPAID";

      return {
        userId: demoUser.id,
        serviceId: svc.id,
        clientName: client.name,
        clientPhone: client.phone,
        clientEmail: client.email,
        clientNotes: plan.notes ?? null,
        currency: "LKR",
        priceSnapshot: svc.price,
        paymentStatus,
        source: plan.source,
        status: plan.status,
        startTime,
        endTime,
        statusUpdatedAt: plan.status === "CANCELLED" ? startTime : null,
      };
    });

    const createdBookings = await tx.booking.createManyAndReturn({
      data: bookingRowsInput,
      select: { id: true },
    });

    const paymentRecordsData: Array<{
      userId: string;
      bookingId: string;
      type: "PAYMENT" | "DEPOSIT" | "REFUND";
      method: "CASH" | "BANK_TRANSFER" | "ONLINE_DEPOSIT";
      amount: number;
      currency: string;
      reference: string;
      notes: string;
      recordedAt: Date;
    }> = [];

    let paymentCounter = 0;

    for (let i = 0; i < bookingPlans.length; i += 1) {
      const plan = bookingPlans[i];
      const svc = createdServices[plan.serviceIndex];
      const createdBooking = createdBookings[i];
      const startTime = bookingRowsInput[i].startTime;
      const recordTimestamp =
        startTime.getTime() <= now.getTime() ? startTime : now;

      if (plan.paymentPlan === "FULL_CASH" && svc.price > 0) {
        paymentCounter += 1;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "PAYMENT",
          method: "CASH",
          amount: svc.price,
          currency: "LKR",
          reference: `CSH-${String(1040 + paymentCounter)}`,
          notes: "Settled in full at reception desk",
          recordedAt: recordTimestamp,
        });
      } else if (plan.paymentPlan === "FULL_BANK" && svc.price > 0) {
        paymentCounter += 1;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "PAYMENT",
          method: "BANK_TRANSFER",
          amount: svc.price,
          currency: "LKR",
          reference: `SLIPS-${String(8810 + paymentCounter)}`,
          notes: "Verified Commercial Bank / Sampath transfer",
          recordedAt: recordTimestamp,
        });
      } else if (plan.paymentPlan === "DEPOSIT_ONLINE") {
        paymentCounter += 1;
        const depositAmt = svc.depositAmount > 0 ? svc.depositAmount : 250_000;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "DEPOSIT",
          method: "ONLINE_DEPOSIT",
          amount: depositAmt,
          currency: "LKR",
          reference: `DEP-${String(3200 + paymentCounter)}`,
          notes: "Advance slot confirmation deposit",
          recordedAt: recordTimestamp,
        });
      } else if (plan.paymentPlan === "DEPOSIT_BANK") {
        paymentCounter += 1;
        const depositAmt = svc.depositAmount > 0 ? svc.depositAmount : 250_000;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "DEPOSIT",
          method: "BANK_TRANSFER",
          amount: depositAmt,
          currency: "LKR",
          reference: `BANK-DEP-${String(4400 + paymentCounter)}`,
          notes: "Advance booking deposit via CEFT transfer",
          recordedAt: recordTimestamp,
        });
      } else if (plan.paymentPlan === "REFUNDED") {
        const baseRefundAmt = svc.depositAmount > 0 ? svc.depositAmount : svc.price;
        paymentCounter += 1;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "DEPOSIT",
          method: "BANK_TRANSFER",
          amount: baseRefundAmt,
          currency: "LKR",
          reference: `SLIPS-${String(8700 + paymentCounter)}`,
          notes: "Initial booking deposit",
          recordedAt: addMinutes(recordTimestamp, -120),
        });
        paymentCounter += 1;
        paymentRecordsData.push({
          userId: demoUser.id,
          bookingId: createdBooking.id,
          type: "REFUND",
          method: "BANK_TRANSFER",
          amount: baseRefundAmt,
          currency: "LKR",
          reference: `RFD-${String(9100 + paymentCounter)}`,
          notes: "Cancelled with >24h notice — deposit refunded",
          recordedAt: recordTimestamp,
        });
      }
    }

    if (paymentRecordsData.length > 0) {
      await tx.paymentRecord.createMany({
        data: paymentRecordsData,
      });
    }
  },
  {
    maxWait: 10_000,
    timeout: 25_000,
  }
  );

  return demoUser;
}

/**
 * Ensures the Demo Workspace user & sample data exist without wiping an already
 * active interactive demo session unless reset is explicitly requested.
 */
export async function ensureDemoWorkspaceInitialized() {
  const existing = await prisma.user.findUnique({
    where: { clerkId: DEMO_WORKSPACE_CLERK_ID },
    select: {
      id: true,
      clerkId: true,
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
      isDemo: true,
      _count: {
        select: { services: true },
      },
    },
  });

  if (existing && existing.isDemo && existing._count.services > 0) {
    return existing;
  }

  return resetAndSeedDemoWorkspace();
}
