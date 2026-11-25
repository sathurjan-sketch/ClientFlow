import { Suspense } from "react";
import Link from "next/link";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function formatBookingDateTime(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timezone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(date);
  }
}

async function DashboardOverviewContent() {
  const user = await requireCurrentUser();
  const now = new Date();

  const [
    activeServicesCount,
    upcomingBookingsCount,
    totalBookingsCount,
    upcomingBookings,
  ] = await Promise.all([
    prisma.service.count({
      where: { userId: user.id, isActive: true },
    }),
    prisma.booking.count({
      where: {
        userId: user.id,
        status: "CONFIRMED",
        startTime: { gte: now },
      },
    }),
    prisma.booking.count({
      where: { userId: user.id },
    }),
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: "CONFIRMED",
        startTime: { gte: now },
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
      take: 5,
    }),
  ]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Welcome{user.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
              {user.email} &middot; {user.timezone}
            </p>
          </div>
          <Link
            href="/dashboard/settings"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Edit Profile
          </Link>
        </div>
      </section>

      {user.slug ? (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Public Booking Link
              </p>
              <p className="mt-1 truncate font-mono text-sm text-zinc-900 dark:text-zinc-100">
                /{user.slug}
              </p>
            </div>
            <Link
              href={`/${user.slug}`}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              View Public Page
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Complete your public booking profile
              </h2>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300/90">
                Set your unique booking URL slug so clients can browse your
                services and book appointments.
              </p>
            </div>
            <Link
              href="/dashboard/settings"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
            >
              Set Booking URL
            </Link>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Active Services
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {activeServicesCount}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Upcoming Bookings
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {upcomingBookingsCount}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Total Bookings
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {totalBookingsCount}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Upcoming Bookings
          </h2>
          <Link
            href="/dashboard/bookings"
            className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            View all
          </Link>
        </div>

        {upcomingBookings.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No upcoming bookings yet
            </p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Confirmed appointments will appear here once clients book a slot.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {upcomingBookings.map((booking) => (
              <li
                key={booking.id}
                className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {booking.clientName}
                  </p>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {booking.clientEmail} &middot; {booking.service.title} (
                    {booking.service.durationInMinutes} min)
                  </p>
                </div>
                <p className="shrink-0 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  {formatBookingDateTime(booking.startTime, user.timezone)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DashboardOverviewSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="h-7 w-56 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2 h-4 w-72 rounded bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-24 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-24 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
      <div className="h-48 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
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
