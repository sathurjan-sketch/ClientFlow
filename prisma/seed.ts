import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { resetAndSeedDemoWorkspace } from "../src/lib/demo-seed";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const provider = await prisma.user.upsert({
    where: { clerkId: "seed_clerk_demo_user" },
    update: {
      email: "sarah@clientflow.app",
      name: "Sarah Jenkins",
      slug: "sarah-jenkins",
      timezone: "Asia/Colombo",
      currency: "LKR",
      phone: "+94771234567",
      bio: "Independent brand & strategy consultant in Colombo offering focused sessions in person or online.",
      businessAddress: "No. 42, Dharmapala Mawatha, Colombo 07",
      cancellationNoticeHours: 24,
      isDemo: false,
    },
    create: {
      clerkId: "seed_clerk_demo_user",
      email: "sarah@clientflow.app",
      name: "Sarah Jenkins",
      slug: "sarah-jenkins",
      timezone: "Asia/Colombo",
      currency: "LKR",
      phone: "+94771234567",
      bio: "Independent brand & strategy consultant in Colombo offering focused sessions in person or online.",
      businessAddress: "No. 42, Dharmapala Mawatha, Colombo 07",
      cancellationNoticeHours: 24,
      isDemo: false,
    },
  });

  const services = [
    {
      id: "seed_service_consultation",
      title: "30-Min Discovery Call",
      description:
        "Complimentary introductory call to understand your goals and recommend next steps.",
      durationInMinutes: 30,
      price: 0,
      currency: "LKR",
      locationType: "ONLINE" as const,
      locationDetails: "Google Meet link sent in confirmation email",
      paymentPolicy: "PAY_LATER" as const,
      depositAmount: 0,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      minNoticeMinutes: 60,
      maxHorizonDays: 60,
      isActive: true,
    },
    {
      id: "seed_service_strategy",
      title: "60-Min Business Consultation",
      description:
        "Practical one-on-one working session covering positioning, pricing, and client workflows.",
      durationInMinutes: 60,
      price: 350_000, // Rs. 3,500
      currency: "LKR",
      locationType: "IN_PERSON" as const,
      locationDetails: "Colombo 07 studio or online session on request",
      paymentPolicy: "PAY_LATER" as const,
      depositAmount: 0,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
      minNoticeMinutes: 60,
      maxHorizonDays: 60,
      isActive: true,
    },
    {
      id: "seed_service_deep_dive",
      title: "90-Min Brand & Growth Intensive",
      description:
        "Extended strategy workshop with a written execution checklist and follow-up plan.",
      durationInMinutes: 90,
      price: 800_000, // Rs. 8,000
      currency: "LKR",
      locationType: "IN_PERSON" as const,
      locationDetails: "Colombo 07 studio",
      paymentPolicy: "DEPOSIT_REQUIRED" as const,
      depositAmount: 250_000, // Rs. 2,500 advance deposit
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 15,
      minNoticeMinutes: 120,
      maxHorizonDays: 60,
      isActive: true,
    },
  ];

  for (const service of services) {
    await prisma.service.upsert({
      where: { id: service.id },
      update: {
        userId: provider.id,
        title: service.title,
        description: service.description,
        durationInMinutes: service.durationInMinutes,
        price: service.price,
        currency: service.currency,
        locationType: service.locationType,
        locationDetails: service.locationDetails,
        paymentPolicy: service.paymentPolicy,
        depositAmount: service.depositAmount,
        bufferBeforeMinutes: service.bufferBeforeMinutes,
        bufferAfterMinutes: service.bufferAfterMinutes,
        minNoticeMinutes: service.minNoticeMinutes,
        maxHorizonDays: service.maxHorizonDays,
        isActive: service.isActive,
      },
      create: {
        id: service.id,
        userId: provider.id,
        title: service.title,
        description: service.description,
        durationInMinutes: service.durationInMinutes,
        price: service.price,
        currency: service.currency,
        locationType: service.locationType,
        locationDetails: service.locationDetails,
        paymentPolicy: service.paymentPolicy,
        depositAmount: service.depositAmount,
        bufferBeforeMinutes: service.bufferBeforeMinutes,
        bufferAfterMinutes: service.bufferAfterMinutes,
        minNoticeMinutes: service.minNoticeMinutes,
        maxHorizonDays: service.maxHorizonDays,
        isActive: service.isActive,
      },
    });
  }

  await prisma.availability.deleteMany({
    where: { userId: provider.id },
  });

  await prisma.availability.createMany({
    data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      userId: provider.id,
      dayOfWeek,
      startTime: "09:00",
      endTime: "17:00",
    })),
  });

  const demoUser = await resetAndSeedDemoWorkspace();

  console.log(
    `Seeded provider ${provider.slug} (${provider.id}) and Demo Workspace ${demoUser.slug} (${demoUser.id}).`
  );
}

main()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
