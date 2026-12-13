import { Suspense } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Wallet,
} from "lucide-react";
import type { DailyBookingPoint } from "@/components/dashboard/BookingActivityChart";
import { NewBookingModal } from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const ShareBookingKit = dynamic(
  () =>
    import("@/components/ui/ShareBookingKit").then((m) => m.ShareBookingKit),
  {
    loading: () => <Skeleton className="h-44" />,
  }
);

const BookingActivityChart = dynamic(
  () =>
    import("@/components/dashboard/BookingActivityChart").then(
      (m) => m.BookingActivityChart
    ),
  {
    loading: () => <Skeleton className="h-64" />,
  }
);
import { requireCurrentUser } from "@/lib/auth";
import {
  computePaymentLedgerSummary,
  formatPrimaryAndSecondaryCurrency,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import {
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
  zonedWallTimeToUtc,
} from "@/lib/slots";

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

function getGreetingHeading(
  name: string | null | undefined,
  date: Date,
  timeZone: string
): string {
  let hour = 12;
  try {
    const rawHour = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(date);
    const parsed = Number.parseInt(rawHour, 10);
    if (!Number.isNaN(parsed)) {
      hour = parsed === 24 ? 0 : parsed;
    }
  } catch {
    hour = date.getUTCHours();
  }

  const period =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const trimmedName = name?.trim();
  return trimmedName ? `${period}, ${trimmedName}` : period;
}

function formatOverviewDateLabel(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  }
}

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "primary",
  CANCELLED: "danger",
  NO_SHOW: "outline",
};

async function DashboardOverviewContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const todayStr = formatDateYYYYMMDDInZone(now, user.timezone);
  const todayFormattedLabel = formatOverviewDateLabel(now, user.timezone);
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
  const recentDateKeys = buildRecentDateKeys(todayStr, 30);
  const chartStartUtc = zonedWallTimeToUtc(
    recentDateKeys[0] ?? todayStr,
    "00:00",
    user.timezone
  );

  const [
    todayBookings,
    upcomingBookingsCount,
    activeServices,
    totalBookingsCount,
    availabilities,
    monthPaymentRecords,
    recentActivityBookings,
  ] = await Promise.all([
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: { in: ["CONFIRMED", "PENDING", "COMPLETED"] },
        startTime: { gte: todayStartUtc, lt: todayEndUtc },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
        status: true,
        paymentStatus: true,
        clientName: true,
        service: {
          select: {
            title: true,
            durationInMinutes: true,
          },
        },
      },
      orderBy: { startTime: "asc" },
      take: 10,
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

  const activeTodayCount = todayBookings.filter(
    (b) => b.status === "CONFIRMED" || b.status === "PENDING"
  ).length;
  const activeServicesCount = activeServices.length;
  const enabledDays = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );
  const availabilityCount = enabledDays.length;

  const trimmedName = user.name?.trim() || "";
  const displayName = trimmedName || "Provider";
  const greetingHeading = getGreetingHeading(user.name, now, user.timezone);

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
      title: "Business profile & WhatsApp",
      description:
        user.slug && user.phone
          ? `Storefront /${user.slug} ready`
          : "Add booking slug & +94 mobile",
      done: Boolean(user.slug && user.phone),
      href: "/dashboard/settings",
      cta: "Finish profile",
    },
    {
      title: "First active service",
      description:
        activeServicesCount > 0
          ? `${activeServicesCount} active published`
          : "Add session duration & LKR/USD fee",
      done: activeServicesCount > 0,
      href: "/dashboard/services/new",
      cta: "Add service",
    },
    {
      title: "Weekly availability",
      description:
        availabilityCount > 0
          ? `${availabilityCount} working days set`
          : "Configure hours & holiday closures",
      done: availabilityCount > 0,
      href: "/dashboard/schedule",
      cta: "Set hours",
    },
    {
      title: "Booking link & QR kit",
      description: user.slug
        ? `Share /${user.slug} via WhatsApp`
        : "Claim slug to unlock QR kit",
      done: Boolean(user.slug),
      href: user.slug ? "#share-booking-kit" : "/dashboard/settings",
      cta: user.slug ? "View QR kit" : "Set slug",
    },
    {
      title: "First booking recorded",
      description:
        totalBookingsCount > 0
          ? `${totalBookingsCount} ${totalBookingsCount === 1 ? "booking" : "bookings"} logged`
          : "Create a manual or test booking",
      done: totalBookingsCount > 0,
      href: user.slug ? `/${user.slug}` : "/dashboard/bookings",
      cta: user.slug ? "Book slot" : "New booking",
    },
  ];

  const completedSteps = onboardingSteps.filter((step) => step.done).length;
  const progressPercent = Math.round(
    (completedSteps / onboardingSteps.length) * 100
  );
  const onboardingComplete = completedSteps === onboardingSteps.length;
  const remainingSteps = onboardingSteps.filter((step) => !step.done);

  const stats = [
    {
      label: "Today's Bookings",
      value: String(activeTodayCount),
      secondary: null as string | null,
      icon: Calendar,
      iconTone: "bg-primary-soft text-primary",
      hint: "Active today",
    },
    {
      label: "Upcoming Bookings",
      value: String(upcomingBookingsCount),
      secondary: null as string | null,
      icon: Clock,
      iconTone: "bg-accent-soft text-accent",
      hint: "Scheduled ahead",
    },
    {
      label: "Active Services",
      value: String(activeServicesCount),
      secondary: null as string | null,
      icon: Layers,
      iconTone:
        "bg-[#172B4D]/10 text-[#172B4D] dark:bg-surface-elevated dark:text-heading",
      hint: "Bookable online",
    },
    {
      label: "Monthly Revenue",
      value: monthlyRevenueDisplay.primary,
      secondary: monthlyRevenueDisplay.secondary,
      icon: Wallet,
      iconTone: "bg-success-soft text-success",
      hint: "Collected this month",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
              {greetingHeading}
            </h1>
            <Badge variant="outline" className="tabular-nums">
              <Calendar className="h-3 w-3 text-primary" aria-hidden="true" />
              <span>{todayFormattedLabel}</span>
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Here&apos;s what&apos;s happening with your business today.
          </p>
        </div>

        <NewBookingModal
          providerId={user.id}
          providerTimezone={user.timezone}
          services={activeServices}
          enabledDaysOfWeek={enabledDays}
          buttonLabel="New Booking"
        />
      </div>

      {/* 4 Primary KPI Cards */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {stats.map(({ label, value, secondary, icon: Icon, iconTone, hint }) => (
          <Card key={label}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[12.5px] font-medium text-muted">
                  {label}
                </span>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${iconTone}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2.5 text-[30px] font-bold leading-none tracking-[-0.025em] text-heading tabular-nums sm:text-[32px]">
                {value}
              </p>
              {secondary ? (
                <p className="mt-1.5 text-xs font-medium text-primary tabular-nums">
                  + {secondary}
                </p>
              ) : null}
              <p className="mt-1.5 text-[12px] text-muted">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Responsive Two-Column Main Dashboard Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        {/* Left / Primary Column */}
        <div className="space-y-6 xl:col-span-8">
          {/* Booking Analytics */}
          <BookingActivityChart
            data={dailyActivity}
            timezone={user.timezone}
            storefrontHref={user.slug ? `/${user.slug}` : undefined}
          />

          {/* Today's Appointments */}
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Today&apos;s Appointments</CardTitle>
                <p className="mt-0.5 text-[12px] text-muted">
                  Schedule in {user.timezone}
                </p>
              </div>
              <Link
                href="/dashboard/bookings"
                className="inline-flex min-h-[34px] items-center gap-1 text-[13px] font-medium text-primary transition-colors duration-150 hover:text-primary-hover"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            {todayBookings.length === 0 ? (
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col items-start justify-between gap-4 rounded-[10px] border border-dashed border-border bg-surface-elevated/45 px-4 py-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-border bg-surface text-primary">
                      <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-heading">
                        No appointments scheduled for today
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Create a manual booking or share your booking link to fill
                        open slots.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <NewBookingModal
                      providerId={user.id}
                      providerTimezone={user.timezone}
                      services={activeServices}
                      enabledDaysOfWeek={enabledDays}
                      buttonLabel="Create booking"
                      buttonVariant="primary"
                      buttonSize="sm"
                    />
                    {upcomingBookingsCount > 0 ? (
                      <Link
                        href="/dashboard/bookings"
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <span>{upcomingBookingsCount} upcoming</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            ) : (
              <ul className="divide-y divide-border">
                {todayBookings.map((booking) => {
                  const startLabel = formatUtcTimeInZone(
                    booking.startTime,
                    user.timezone
                  );
                  const endLabel = formatUtcTimeInZone(
                    booking.endTime,
                    user.timezone
                  );

                  return (
                    <li
                      key={booking.id}
                      className="flex flex-col gap-1.5 px-5 py-3 transition-colors duration-150 hover:bg-surface-hover sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="w-20 shrink-0 text-[13px] font-semibold text-heading tabular-nums">
                          {startLabel}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-heading">
                            {booking.clientName}
                          </p>
                          <p className="truncate text-[12px] text-muted tabular-nums">
                            {booking.service.title} &middot; {startLabel} &ndash;{" "}
                            {endLabel}
                          </p>
                        </div>
                      </div>

                      <Badge
                        variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}
                        className="w-fit shrink-0"
                      >
                        {booking.status === "NO_SHOW"
                          ? "No-show"
                          : booking.status.charAt(0) +
                            booking.status.slice(1).toLowerCase()}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* Right / Secondary Column */}
        <div className="space-y-6 xl:col-span-4">
          {user.slug ? (
            <div id="share-booking-kit">
              <ShareBookingKit
                mode="panel"
                path={`/${user.slug}`}
                title={displayName}
                filenameSlug={user.slug}
              />
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Public Booking Link</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs leading-relaxed text-muted">
                  Set your workspace slug in Settings to unlock your shareable
                  booking link and downloadable QR poster.
                </p>
                <Link
                  href="/dashboard/settings"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Claim Booking Slug
                </Link>
              </CardContent>
            </Card>
          )}

          {!onboardingComplete ? (
            <Card className="border-primary-border/70">
              <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle>Workspace Setup</CardTitle>
                  <p className="mt-0.5 text-[12px] text-muted tabular-nums">
                    {completedSteps} / {onboardingSteps.length} complete
                  </p>
                </div>
                <Badge variant="primary" className="tabular-nums">
                  {progressPercent}%
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="space-y-2">
                  {remainingSteps.map((step) => (
                    <Link
                      key={step.title}
                      href={step.href}
                      className="group flex items-center justify-between gap-2 rounded-[8px] border border-border bg-surface-elevated/45 px-3 py-2 text-xs transition-colors duration-150 hover:border-primary/40 hover:bg-surface-hover"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Circle
                          className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-primary"
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-heading">
                          {step.title}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary">
                        <span>{step.cta}</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <details className="rounded-[12px] border border-border bg-surface px-5 py-3.5 shadow-[var(--shadow-card)] transition-colors duration-150">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-heading">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 text-success"
                    aria-hidden="true"
                  />
                  <span>Setup complete ({completedSteps} / 5)</span>
                </span>
                <Badge variant="success">100% Ready</Badge>
              </summary>
              <ul className="mt-3 divide-y divide-border border-t border-border pt-2">
                {onboardingSteps.map((step) => (
                  <li
                    key={step.title}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <span className="text-muted">{step.title}</span>
                    <Link
                      href={step.href}
                      className="font-semibold text-primary hover:underline"
                    >
                      {step.cta}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
        <div className="space-y-6 xl:col-span-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-52" />
        </div>
      </div>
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
