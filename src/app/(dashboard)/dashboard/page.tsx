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
import { EmptyState } from "@/components/ui/EmptyState";
import { ShareBookingKit } from "@/components/ui/ShareBookingKit";
import { Skeleton } from "@/components/ui/Skeleton";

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
  const greetingHeading = trimmedName ? `Hii, ${trimmedName}` : "Hii";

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
  const remainingStepsCount = onboardingSteps.length - completedSteps;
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
      iconTone: "text-primary",
      hint: "Active today",
    },
    {
      label: "Upcoming Bookings",
      value: String(upcomingBookingsCount),
      secondary: null as string | null,
      icon: Clock,
      iconTone: "text-primary",
      hint: "Scheduled ahead",
    },
    {
      label: "Active Services",
      value: String(activeServicesCount),
      secondary: null as string | null,
      icon: Layers,
      iconTone: "text-muted",
      hint: "Bookable online",
    },
    {
      label: "Monthly Revenue",
      value: monthlyRevenueDisplay.primary,
      secondary: monthlyRevenueDisplay.secondary,
      icon: Wallet,
      iconTone: "text-success",
      hint: "Collected this month",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Welcome Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            {greetingHeading}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Here&apos;s what&apos;s happening with your business today.{" "}
            <span className="text-heading/80 font-medium tabular-nums">
              &middot; {todayFormattedLabel}
            </span>
          </p>
        </div>

        <NewBookingModal
          providerId={user.id}
          providerTimezone={user.timezone}
          services={activeServices}
          enabledDaysOfWeek={enabledDays}
          buttonLabel="Create booking"
        />
      </div>

      {/* Compact Workspace Setup Banner */}
      {!onboardingComplete ? (
        <Card className="border-primary-border/70 bg-primary-soft/20 dark:bg-primary-soft/40">
          <CardContent className="space-y-3 p-4 sm:px-6 sm:py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-[13.5px] font-semibold text-heading">
                  Complete workspace setup
                </span>
                <Badge variant="primary" className="tabular-nums">
                  {progressPercent}% &middot; {remainingStepsCount}{" "}
                  {remainingStepsCount === 1 ? "step left" : "steps left"}
                </Badge>
              </div>
              <span className="text-[12px] text-muted tabular-nums">
                {completedSteps} of {onboardingSteps.length} ready
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
              {remainingSteps.map((step) => (
                <Link
                  key={step.title}
                  href={step.href}
                  className="group flex items-center justify-between gap-2 rounded-[8px] border border-border bg-surface px-3 py-2 text-xs transition-colors duration-150 hover:border-primary/40 hover:bg-surface-hover"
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
      ) : null}

      {/* 4 Primary KPI Cards */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {stats.map(({ label, value, secondary, icon: Icon, iconTone, hint }) => (
          <Card key={label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-muted">
                  {label}
                </span>
                <Icon
                  className={`h-4 w-4 shrink-0 ${iconTone}`}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-3 text-[30px] font-bold leading-none tracking-[-0.025em] text-heading tabular-nums sm:text-[32px]">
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

      {/* Today's Appointments (Compact & High-Density) */}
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
          <CardContent className="py-5">
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
              title="No bookings yet"
              description="You have no appointments scheduled for today."
              className="border-0 py-3 shadow-none"
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <NewBookingModal
                    providerId={user.id}
                    providerTimezone={user.timezone}
                    services={activeServices}
                    enabledDaysOfWeek={enabledDays}
                    buttonLabel="Create your first booking"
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
                      <span>
                        View {upcomingBookingsCount} upcoming
                      </span>
                    </Link>
                  ) : null}
                </div>
              }
            />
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

      {/* Booking Analytics */}
      <BookingActivityChart
        data={dailyActivity}
        timezone={user.timezone}
        storefrontHref={user.slug ? `/${user.slug}` : undefined}
      />

      {/* Public Booking Link Panel */}
      {user.slug ? (
        <div id="share-booking-kit">
          <ShareBookingKit
            mode="compact"
            path={`/${user.slug}`}
            title={displayName}
            filenameSlug={user.slug}
          />
        </div>
      ) : null}

      {onboardingComplete ? (
        <details className="rounded-[12px] border border-border bg-surface px-5 py-3 shadow-[var(--shadow-card)] transition-colors duration-150">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-heading">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-success"
                aria-hidden="true"
              />
              <span>Workspace setup complete (5 of 5 milestones ready)</span>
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
      ) : null}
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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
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
