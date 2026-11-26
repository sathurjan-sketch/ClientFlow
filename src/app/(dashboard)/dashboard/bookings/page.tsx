import { Suspense } from "react";
import Link from "next/link";
import { BookingRowActions } from "@/components/dashboard/BookingRowActions";
import type { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatUtcTimeInZone } from "@/lib/slots";

type BookingFilter = "upcoming" | "past" | "cancelled";

function normalizeFilter(raw?: string): BookingFilter {
  if (raw === "past" || raw === "cancelled") {
    return raw;
  }
  return "upcoming";
}

function formatDateInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeZone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(date);
  }
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  CONFIRMED:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30",
  PENDING:
    "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-500/30",
  CANCELLED:
    "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-500/30",
};

const EMPTY_STATE_COPY: Record<
  BookingFilter,
  { title: string; description: string }
> = {
  upcoming: {
    title: "No upcoming bookings",
    description:
      "Confirmed client appointments scheduled for the future will appear here.",
  },
  past: {
    title: "No past bookings",
    description: "Completed appointments will appear here after they occur.",
  },
  cancelled: {
    title: "No cancelled bookings",
    description: "Any cancelled appointments will be listed here.",
  },
};

async function BookingsContent({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const [{ filter: rawFilter }, user] = await Promise.all([
    searchParams,
    requireCurrentUser(),
  ]);

  const filter = normalizeFilter(rawFilter);
  const now = new Date();

  const upcomingWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: { in: ["CONFIRMED", "PENDING"] },
    startTime: { gte: now },
  };
  const pastWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: { in: ["CONFIRMED", "PENDING"] },
    startTime: { lt: now },
  };
  const cancelledWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: "CANCELLED",
  };

  const activeWhere =
    filter === "past"
      ? pastWhere
      : filter === "cancelled"
        ? cancelledWhere
        : upcomingWhere;

  const [upcomingCount, pastCount, cancelledCount, bookings] =
    await Promise.all([
      prisma.booking.count({ where: upcomingWhere }),
      prisma.booking.count({ where: pastWhere }),
      prisma.booking.count({ where: cancelledWhere }),
      prisma.booking.findMany({
        where: activeWhere,
        include: {
          service: {
            select: {
              title: true,
              durationInMinutes: true,
              price: true,
            },
          },
        },
        orderBy: {
          startTime: filter === "upcoming" ? "asc" : "desc",
        },
      }),
    ]);

  const tabs: Array<{ key: BookingFilter; label: string; count: number }> = [
    { key: "upcoming", label: "Upcoming", count: upcomingCount },
    { key: "past", label: "Past", count: pastCount },
    { key: "cancelled", label: "Cancelled", count: cancelledCount },
  ];

  const emptyState = EMPTY_STATE_COPY[filter];

  return (
    <div className="space-y-6">
      <nav
        aria-label="Booking status filters"
        className="flex flex-wrap gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800"
      >
        {tabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/dashboard/bookings?filter=${tab.key}`}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isActive
                    ? "bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {emptyState.title}
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {emptyState.description}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const formattedDate = formatDateInZone(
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
            const badgeClasses =
              STATUS_BADGE_CLASSES[booking.status] ??
              STATUS_BADGE_CLASSES.CONFIRMED;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${badgeClasses}`}
                      >
                        {booking.status}
                      </span>
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {formattedDate} &middot; {startLabel} &ndash; {endLabel}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        ({user.timezone})
                      </span>
                    </div>

                    <div className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      {booking.service.title}{" "}
                      <span className="font-normal text-zinc-500 dark:text-zinc-400">
                        ({formatDuration(booking.service.durationInMinutes)} &middot;{" "}
                        {formatPriceFromCents(booking.service.price)})
                      </span>
                    </div>

                    <div className="text-sm text-zinc-600 dark:text-zinc-400">
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        {booking.clientName}
                      </span>{" "}
                      &middot;{" "}
                      <a
                        href={`mailto:${booking.clientEmail}`}
                        className="hover:underline"
                      >
                        {booking.clientEmail}
                      </a>
                    </div>

                    {booking.clientNotes ? (
                      <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                        {booking.clientNotes}
                      </p>
                    ) : null}
                  </div>

                  {filter === "upcoming" ? (
                    <div className="shrink-0">
                      <BookingRowActions
                        bookingId={booking.id}
                        clientName={booking.clientName}
                      />
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BookingsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div className="h-9 w-28 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-9 w-24 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
        <div className="h-9 w-28 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
      <div className="space-y-4">
        <div className="h-32 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-32 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
    </div>
  );
}

export default function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Bookings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Review upcoming appointments, past sessions, and cancelled bookings.
        </p>
      </div>

      <Suspense fallback={<BookingsSkeleton />}>
        <BookingsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
