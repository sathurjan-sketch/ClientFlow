import { Suspense } from "react";
import Link from "next/link";
import { Globe } from "lucide-react";
import { ScheduleForm } from "@/components/dashboard/ScheduleForm";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateYYYYMMDDInZone } from "@/lib/slots";

async function ScheduleContent() {
  const user = await requireCurrentUser();
  const todayDateStr = formatDateYYYYMMDDInZone(new Date(), user.timezone);

  const [availabilities, overrides] = await Promise.all([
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
  ]);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted">
            <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Active timezone:</span>
            <Badge variant="teal">{user.timezone}</Badge>
          </div>
          <Link
            href="/dashboard/settings"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Change Timezone
          </Link>
        </CardContent>
      </Card>

      <ScheduleForm
        initialAvailabilities={availabilities}
        initialOverrides={overrides}
        todayDateStr={todayDateStr}
      />
    </div>
  );
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16" />
      <Skeleton className="h-96" />
      <Skeleton className="h-64" />
    </div>
  );
}

export default function SchedulePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">
          Availability &amp; Breaks
        </h1>
        <p className="mt-1 text-sm text-muted">
          Configure weekly working intervals, lunch breaks, and Poya or public
          holiday closures.
        </p>
      </div>

      <Suspense fallback={<ScheduleSkeleton />}>
        <ScheduleContent />
      </Suspense>
    </div>
  );
}
