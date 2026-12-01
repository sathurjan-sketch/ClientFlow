import { Suspense } from "react";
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
import {
  BookingActivityChart,
  type DailyBookingPoint,
} from "@/components/dashboard/BookingActivityChart";
import { NewBookingModal } from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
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

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "default",
  CANCELLED: "danger",
  NO_SHOW: "outline",
};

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
      title: "01. Business profile & WhatsApp contact",
      description:
        user.slug && user.phone
          ? `Storefront /${user.slug} & WhatsApp ready`
          : "Add your public booking slug and Sri Lankan WhatsApp number.",
      done: Boolean(user.slug && user.phone),
      href: "/dashboard/settings",
      cta: "Finish Profile",
    },
    {
      title: "02. First active service",
      description:
        activeServicesCount > 0
          ? `${activeServicesCount} active ${activeServicesCount === 1 ? "service" : "services"} published`
          : "Add a session with duration, LKR/USD fee, and payment terms.",
      done: activeServicesCount > 0,
      href: "/dashboard/services/new",
      cta: "Add Service",
    },
    {
      title: "03. Weekly availability hours",
      description:
        availabilityCount > 0
          ? `${availabilityCount} ${availabilityCount === 1 ? "day" : "days"} open in ${user.timezone}`
          : "Set weekly intervals and Sri Lankan holiday closures.",
      done: availabilityCount > 0,
      href: "/dashboard/schedule",
      cta: "Set Hours",
    },
    {
      title: "04. Share public booking link or QR code",
      description: user.slug
        ? `Ready to share /${user.slug} via WhatsApp or QR kit`
        : "Claim your slug first to unlock your printable QR code kit.",
      done: Boolean(user.slug),
      href: user.slug ? "#share-booking-kit" : "/dashboard/settings",
      cta: user.slug ? "View QR Kit" : "Set Slug",
    },
    {
      title: "05. Complete an end-to-end test booking",
      description:
        totalBookingsCount > 0
          ? `${totalBookingsCount} ${totalBookingsCount === 1 ? "booking" : "bookings"} recorded`
          : "Book a sample slot on your storefront or create a manual entry.",
      done: totalBookingsCount > 0,
      href: user.slug ? `/${user.slug}` : "/dashboard/bookings",
      cta: user.slug ? "Book Test Slot" : "New Booking",
    },
  ];

  const completedSteps = onboardingSteps.filter((step) => step.done).length;
  const progressPercent = Math.round(
    (completedSteps / onboardingSteps.length) * 100
  );
  const onboardingComplete = completedSteps === onboardingSteps.length;

  const stats = [
    {
      label: "Today",
      value: String(activeTodayCount),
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
      label: "Revenue",
      value: monthlyRevenueDisplay.primary,
      secondary: monthlyRevenueDisplay.secondary,
      icon: Wallet,
      hint: "This month",
    },
  ];

  const checklistCard = (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>First-Time Setup Checklist</CardTitle>
          <p className="mt-0.5 text-xs text-muted">
            {completedSteps} of {onboardingSteps.length} milestones completed
          </p>
        </div>
        <Badge variant="primary" className="tabular-nums">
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
                    variant: "secondary",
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
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            {greeting}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Here is what is happening with your business.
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

      {!onboardingComplete ? checklistCard : null}

      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {stats.map(({ label, value, secondary, icon: Icon, hint }) => (
          <Card key={label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {label}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-foreground dark:border dark:border-white/10 dark:bg-white/[0.08] dark:text-white">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-heading tabular-nums sm:text-[28px]">
                {value}
              </p>
              {secondary ? (
                <p className="mt-0.5 text-xs font-medium text-primary tabular-nums">
                  + {secondary}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-muted">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Today&apos;s Appointments</CardTitle>
            <p className="mt-0.5 text-xs text-muted">
              Scheduled for today in {user.timezone}
            </p>
          </div>
          <Link
            href="/dashboard/bookings"
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>

        {todayBookings.length === 0 ? (
          <CardContent className="py-6">
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
              title="No appointments scheduled today"
              description="Upcoming client appointments for today will appear here cleanly with quick links."
              className="border-0 py-4"
              action={
                upcomingBookingsCount > 0 ? (
                  <Link
                    href="/dashboard/bookings"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    <span>
                      View {upcomingBookingsCount} upcoming{" "}
                      {upcomingBookingsCount === 1 ? "booking" : "bookings"}
                    </span>
                  </Link>
                ) : undefined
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
                  className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-surface-elevated/50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex shrink-0 rounded-[8px] bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-heading tabular-nums dark:border dark:border-white/10 dark:bg-white/[0.07] dark:text-white">
                      {startLabel}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-heading">
                        {booking.clientName}
                      </p>
                      <p className="truncate text-xs text-muted">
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

      <BookingActivityChart
        data={dailyActivity}
        timezone={user.timezone}
        storefrontHref={user.slug ? `/${user.slug}` : undefined}
      />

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
        <details className="rounded-[12px] border border-border bg-surface px-5 py-3.5 shadow-xs">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-heading">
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
