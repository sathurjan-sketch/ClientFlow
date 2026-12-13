import { Suspense } from "react";
import Link from "next/link";
import { Globe } from "lucide-react";
import { ScheduleForm } from "@/components/dashboard/ScheduleForm";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { formatDuration } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";

async function ScheduleContent() {
  const user = await requireCurrentUser();
  const todayDateStr = formatDateYYYYMMDDInZone(new Date(), user.timezone);

  const [availabilities, overrides, activeServices] = await Promise.all([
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
        date: { gte: todayDateStr },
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
    prisma.service.findMany({
      where: { userId: user.id, isActive: true },
      select: { durationInMinutes: true },
      orderBy: { durationInMinutes: "asc" },
    }),
  ]);

  const distinctDurations = Array.from(
    new Set(activeServices.map((svc) => svc.durationInMinutes))
  ).sort((a, b) => a - b);

  const slotDurationsSummary =
    distinctDurations.length > 0
      ? distinctDurations.slice(0, 3).map(formatDuration).join(", ") +
        (distinctDurations.length > 3 ? ` +${distinctDurations.length - 3}` : "")
      : "No active services";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            Availability
          </h1>
          <p className="mt-1 text-sm text-muted">
            Set weekly hours, split intervals for breaks, date overrides, and
            Sri Lankan holidays.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Badge variant="primary">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{user.timezone}</span>
          </Badge>
          <Link
            href="/dashboard/settings"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Change timezone
          </Link>
        </div>
      </div>

      <ScheduleForm
        initialAvailabilities={availabilities}
        initialOverrides={overrides}
        todayDateStr={todayDateStr}
        slotDurationsSummary={slotDurationsSummary}
        cancellationNoticeHours={user.cancellationNoticeHours}
        timezone={user.timezone}
      />
    </div>
  );
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <Skeleton className="h-16" />
      <Skeleton className="h-10" />
      <Skeleton className="h-96" />
    </div>
  );
}

export default function SchedulePage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<ScheduleSkeleton />}>
        <ScheduleContent />
      </Suspense>
    </div>
  );
}
