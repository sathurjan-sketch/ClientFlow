import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Layers,
  Wallet,
} from "lucide-react";
import {
  BookingActivityChart,
  type DailyBookingPoint,
} from "@/components/dashboard/BookingActivityChart";
import { NewBookingModal } from "@/components/dashboard/NewBookingModal";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ShareBookingKit } from "@/components/ui/ShareBookingKit";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import {
  computePaymentLedgerSummary,
  formatPrimaryAndSecondaryCurrency,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import {
  formatDateWithDayDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
  zonedWallTimeToUtc,
} from "@/lib/slots";
import { formatSriLankanPhone } from "@/lib/sri-lanka";

function buildRecentDateKeys(todayStr: string, totalDays: number): string[] {
  const [y, m, d] = todayStr.split("-").map(Number);
  const keys: string[] = [];
  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(y, m - 1, d - offset, 12, 0, 0));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    keys.push(`${yy}-${mm}-${dd}`);
  }
  return keys;
}

function getTimeGreeting(timeZone: string, now: Date): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(now);
    const hour = Number(hourStr) % 24;
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Welcome back";
  }
}

async function DashboardOverviewContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const todayStr = formatDateYYYYMMDDInZone(now, user.timezone);
  const todayStartUtc = zonedWallTimeToUtc(todayStr, "00:00", user.timezone);
  const todayEndUtc = new Date(
    zonedWallTimeToUtc(todayStr, "23:59", user.timezone).getTime() + 60_000
  );
  const monthStartStr = `${todayStr.slice(0, 7)}-01`;
  const monthStartUtc = zonedWallTimeToUtc(
    monthStartStr,
    "00:00",
    user.timezone
  );
  const recentDateKeys = buildRecentDateKeys(todayStr, 14);
  const chartStartUtc = zonedWallTimeToUtc(
    recentDateKeys[0] ?? todayStr,
    "00:00",
    user.timezone
  );

  const [
    todayBookingsCount,
    upcomingBookingsCount,
    activeServices,
    totalBookingsCount,
    availabilities,
    upcomingBookings,
    monthPaymentRecords,
    recentActivityBookings,
  ] = await Promise.all([
    prisma.booking.count({
      where: {
        userId: user.id,
        status: { in: ["CONFIRMED", "PENDING"] },
        startTime: { gte: todayStartUtc, lt: todayEndUtc },
      },
    }),
    prisma.booking.count({
      where: {
        userId: user.id,
        status: { in: ["CONFIRMED", "PENDING"] },
        startTime: { gte: now },
      },
    }),
    prisma.service.findMany({
      where: { userId: user.id, isActive: true },
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        maxHorizonDays: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.booking.count({
      where: { userId: user.id },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: { dayOfWeek: true },
    }),
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: { in: ["CONFIRMED", "PENDING"] },
        startTime: { gte: todayStartUtc },
      },
      include: {
        service: {
          select: {
            title: true,
            durationInMinutes: true,
          },
        },
      },
      orderBy: { startTime: "asc" },
      take: 6,
    }),
    prisma.paymentRecord.findMany({
      where: {
        userId: user.id,
        recordedAt: { gte: monthStartUtc, lt: todayEndUtc },
      },
      select: {
        currency: true,
        type: true,
        amount: true,
      },
    }),
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: { not: "CANCELLED" },
        startTime: { gte: chartStartUtc, lt: todayEndUtc },
      },
      select: {
        startTime: true,
      },
    }),
  ]);

  const activeServicesCount = activeServices.length;
  const enabledDays = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );
  const availabilityCount = enabledDays.length;

  const greeting = getTimeGreeting(user.timezone, now);
  const displayName = user.name?.trim() || "Provider";

  const monthlySummary = computePaymentLedgerSummary({
    records: monthPaymentRecords,
    activeBookings: [],
  });
  const monthlyRevenueDisplay = formatPrimaryAndSecondaryCurrency(
    monthlySummary.recordedNet,
    user.currency
  );

  const activityCounts = new Map<string, number>();
  for (const booking of recentActivityBookings) {
    const key = formatDateYYYYMMDDInZone(booking.startTime, user.timezone);
    activityCounts.set(key, (activityCounts.get(key) ?? 0) + 1);
  }
  const dayNameFormatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  const dailyActivity: DailyBookingPoint[] = recentDateKeys.map((dateStr) => {
    const [yy, mm, dd] = dateStr.split("-").map(Number);
    const utcNoon = new Date(Date.UTC(yy, mm - 1, dd, 12, 0, 0));
    return {
      dateStr,
      shortLabel: `${String(dd).padStart(2, "0")}/${String(mm).padStart(2, "0")}`,
      dayName: dayNameFormatter.format(utcNoon),
      count: activityCounts.get(dateStr) ?? 0,
    };
  });

  const onboardingSteps = [
    {
      title: "Create your ClientFlow account",
      description: "Your provider workspace is initialized.",
      done: true,
      href: "/dashboard/settings",
      cta: "Profile",
    },
    {
      title: "Claim your public booking slug",
      description: user.slug
        ? `Active at /${user.slug}`
        : "Pick a custom URL clients can visit anytime.",
      done: Boolean(user.slug),
      href: "/dashboard/settings",
      cta: "Set Slug",
    },
    {
      title: "Publish at least one active service",
      description:
        activeServicesCount > 0
          ? `${activeServicesCount} active ${activeServicesCount === 1 ? "service" : "services"} live`
          : "Add a session type with duration and price.",
      done: activeServicesCount > 0,
      href: "/dashboard/services/new",
      cta: "Add Service",
    },
    {
      title: "Set your weekly availability",
      description:
        availabilityCount > 0
          ? `${availabilityCount} ${availabilityCount === 1 ? "day" : "days"} open for bookings`
          : "Choose working days and hours in your timezone.",
      done: availabilityCount > 0,
      href: "/dashboard/schedule",
      cta: "Set Hours",
    },
    {
      title: "Accept your first client booking",
      description:
        totalBookingsCount > 0
          ? `${totalBookingsCount} ${totalBookingsCount === 1 ? "booking" : "bookings"} recorded`
          : "Share your storefront link or QR code to receive bookings.",
      done: totalBookingsCount > 0,
      href: user.slug ? `/${user.slug}` : "/dashboard/settings",
      cta: user.slug ? "Open Storefront" : "Finish Setup",
    },
  ];

  const completedSteps = onboardingSteps.filter((step) => step.done).length;
  const progressPercent = Math.round(
    (completedSteps / onboardingSteps.length) * 100
  );

  const stats = [
    {
      label: "Today",
      value: String(todayBookingsCount),
      secondary: null as string | null,
      icon: Calendar,
      hint: "Scheduled today",
    },
    {
      label: "Upcoming",
      value: String(upcomingBookingsCount),
      secondary: null as string | null,
      icon: Clock,
      hint: "From right now",
    },
    {
      label: "Active Services",
      value: String(activeServicesCount),
      secondary: null as string | null,
      icon: Layers,
      hint: "Visible to clients",
    },
    {
      label: "Total Bookings",
      value: String(totalBookingsCount),
      secondary: null as string | null,
      icon: CalendarCheck,
      hint: "All time",
    },
    {
      label: "Recorded Revenue",
      value: monthlyRevenueDisplay.primary,
      secondary: monthlyRevenueDisplay.secondary,
      icon: Wallet,
      hint: "This month (ledger only)",
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Overview</Badge>
              <span className="text-xs text-muted">
                {user.timezone} &middot; {user.currency}
              </span>
            </div>
            <h1 className="mt-2 truncate text-2xl font-semibold tracking-tight text-heading">
              {greeting}, {displayName}
            </h1>
            <p className="mt-1 truncate text-sm text-muted">{user.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user.slug ? (
              <Link
                href={`/${user.slug}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Open Storefront</span>
              </Link>
            ) : null}

            <NewBookingModal
              providerId={user.id}
              providerTimezone={user.timezone}
              services={activeServices}
              enabledDaysOfWeek={enabledDays}
              buttonLabel="New Booking"
            />
          </div>
        </CardContent>
      </Card>

      {user.slug ? (
        <ShareBookingKit
          path={`/${user.slug}`}
          title={displayName}
          filenameSlug={user.slug}
        />
      ) : null}

      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5"
      >
        {stats.map(({ label, value, secondary, icon: Icon, hint }, idx) => (
          <Card
            key={label}
            className={
              idx === stats.length - 1
                ? "col-span-2 sm:col-span-1"
                : undefined
            }
          >
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {label}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-heading tabular-nums sm:text-3xl">
                {value}
              </p>
              {secondary ? (
                <p className="mt-0.5 text-xs font-medium text-primary">
                  + {secondary}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-muted">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <BookingActivityChart data={dailyActivity} timezone={user.timezone} />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>First-Time Setup Checklist</CardTitle>
            <p className="mt-0.5 text-xs text-muted">
              {completedSteps} of {onboardingSteps.length} milestones completed
            </p>
          </div>
          <Badge
            variant={
              completedSteps === onboardingSteps.length ? "success" : "teal"
            }
          >
            {progressPercent}% Ready
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <ul className="divide-y divide-border">
            {onboardingSteps.map((step) => (
              <li
                key={step.title}
                className="flex flex-col gap-3 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  {step.done ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-success"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-5 w-5 shrink-0 text-muted"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        step.done ? "text-muted line-through" : "text-heading"
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-xs text-muted">{step.description}</p>
                  </div>
                </div>

                {!step.done ? (
                  <Link
                    href={step.href}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "w-full shrink-0 sm:w-auto",
                    })}
                  >
                    <span>{step.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <Badge variant="success" className="w-fit shrink-0">
                    Done
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Today&apos;s &amp; Upcoming Appointments</CardTitle>
            <p className="mt-0.5 text-xs text-muted">
              Times shown in {user.timezone}
            </p>
          </div>
          <Link
            href="/dashboard/bookings"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </CardHeader>

        {upcomingBookings.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={<CalendarCheck className="h-6 w-6" aria-hidden="true" />}
              title="No upcoming appointments"
              description="Confirmed client bookings for today and upcoming days will appear here automatically."
              className="border-0 py-8"
            />
          </CardContent>
        ) : (
          <ul className="divide-y divide-border">
            {upcomingBookings.map((booking) => {
              const dateLabel = formatDateWithDayDDMMYYYY(
                booking.startTime,
                user.timezone
              );
              const startLabel = formatUtcTimeInZone(
                booking.startTime,
                user.timezone
              );
              const endLabel = formatUtcTimeInZone(
                booking.endTime,
                user.timezone
              );
              const contactLine = [
                booking.clientPhone
                  ? formatSriLankanPhone(booking.clientPhone)
                  : null,
                booking.clientEmail,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li
                  key={booking.id}
                  className="flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-surface-elevated/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-heading">
                        {booking.clientName}
                      </p>
                      <Badge
                        variant={
                          booking.status === "CONFIRMED" ? "success" : "warning"
                        }
                      >
                        {booking.status}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted">
                      {booking.service.title} ({booking.service.durationInMinutes}{" "}
                      min){contactLine ? ` · ${contactLine}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-sm font-semibold text-heading">
                      {dateLabel}
                    </p>
                    <p className="text-xs text-muted">
                      {startLabel} &ndash; {endLabel}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function DashboardOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
      <Skeleton className="h-56" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardOverviewSkeleton />}>
      <DashboardOverviewContent />
    </Suspense>
  );
}
