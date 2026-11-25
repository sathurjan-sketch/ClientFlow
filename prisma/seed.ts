import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const provider = await prisma.user.upsert({
    where: { clerkId: "seed_clerk_demo_user" },
    update: {
      email: "demo@clientflow.app",
      name: "Sarah Jenkins",
      slug: "sarah-jenkins",
      timezone: "Asia/Colombo",
    },
    create: {
      clerkId: "seed_clerk_demo_user",
      email: "demo@clientflow.app",
      name: "Sarah Jenkins",
      slug: "sarah-jenkins",
      timezone: "Asia/Colombo",
    },
  });

  const services = [
    {
      id: "seed_service_consultation",
      title: "30-Min Discovery Call",
      description: "Initial consultation to discuss your goals and project scope.",
      durationInMinutes: 30,
      price: 0,
      isActive: true,
    },
    {
      id: "seed_service_strategy",
      title: "60-Min Strategy Session",
      description: "Deep-dive working session with an actionable roadmap.",
      durationInMinutes: 60,
      price: 7500,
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
        isActive: service.isActive,
      },
      create: {
        id: service.id,
        userId: provider.id,
        title: service.title,
        description: service.description,
        durationInMinutes: service.durationInMinutes,
        price: service.price,
        isActive: service.isActive,
      },
    });
  }

  for (const dayOfWeek of [1, 2, 3, 4, 5]) {
    await prisma.availability.upsert({
      where: {
        userId_dayOfWeek: {
          userId: provider.id,
          dayOfWeek,
        },
      },
      update: {
        startTime: "09:00",
        endTime: "17:00",
      },
      create: {
        userId: provider.id,
        dayOfWeek,
        startTime: "09:00",
        endTime: "17:00",
      },
    });
  }

  console.log(`Seeded provider ${provider.slug} (${provider.id}) with 2 services and Mon-Fri availability.`);
}

main()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
