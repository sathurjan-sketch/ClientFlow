import { Suspense } from "react";
import Link from "next/link";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ScheduleForm } from "@/components/dashboard/ScheduleForm";

async function ScheduleContent() {
  const user = await requireCurrentUser();

  const availabilities = await prisma.availability.findMany({
    where: { userId: user.id },
    select: {
      dayOfWeek: true,
      startTime: true,
      endTime: true,
    },
    orderBy: { dayOfWeek: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
        <div className="text-sm text-zinc-600 dark:text-zinc-400">
          Active timezone:{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {user.timezone}
          </span>
        </div>
        <Link
          href="/dashboard/settings"
          className="text-sm font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100"
        >
          Change timezone
        </Link>
      </div>

      <ScheduleForm initialAvailabilities={availabilities} />
    </div>
  );
}

function ScheduleSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-14 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-96 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  );
}

export default function SchedulePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Schedule
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Configure your weekly working hours for incoming bookings.
        </p>
      </div>

      <Suspense fallback={<ScheduleSkeleton />}>
        <ScheduleContent />
      </Suspense>
    </div>
  );
}
