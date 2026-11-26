import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatUtcTimeInZone } from "@/lib/slots";

function formatDateInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeZone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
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

async function ConfirmationContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      clientName: true,
      clientEmail: true,
      clientNotes: true,
      startTime: true,
      endTime: true,
      status: true,
      service: {
        select: {
          title: true,
          durationInMinutes: true,
          price: true,
        },
      },
      user: {
        select: {
          name: true,
          slug: true,
          timezone: true,
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const providerName = booking.user.name || booking.user.slug || "Provider";
  const providerTimezone = booking.user.timezone;
  const formattedDate = formatDateInZone(booking.startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(booking.startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(booking.endTime, providerTimezone);
  const statusClasses =
    STATUS_BADGE_CLASSES[booking.status] ?? STATUS_BADGE_CLASSES.CONFIRMED;

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-3 border-b border-zinc-200 pb-6 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Booking Receipt
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {booking.status === "CANCELLED"
              ? "Booking Cancelled"
              : "Your Appointment is Confirmed"}
          </h1>
          <p className="mt-1 text-xs font-mono text-zinc-500 dark:text-zinc-400">
            Ref: {booking.id}
          </p>
        </div>

        <span
          className={`inline-flex w-fit shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses}`}
        >
          {booking.status}
        </span>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Provider
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {providerName}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Service
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {booking.service.title} (
            {formatDuration(booking.service.durationInMinutes)} &middot;{" "}
            {formatPriceFromCents(booking.service.price)})
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Date
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {formattedDate}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Time
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {startLabel} &ndash; {endLabel}{" "}
            <span className="font-normal text-zinc-500 dark:text-zinc-400">
              ({providerTimezone})
            </span>
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Client Name
          </dt>
          <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">
            {booking.clientName}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Client Email
          </dt>
          <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">
            {booking.clientEmail}
          </dd>
        </div>

        {booking.clientNotes ? (
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Notes
            </dt>
            <dd className="mt-1 whitespace-pre-wrap rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
              {booking.clientNotes}
            </dd>
          </div>
        ) : null}
      </dl>

      {booking.user.slug ? (
        <div className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
          <Link
            href={`/${booking.user.slug}`}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            &larr; Back to {providerName}&apos;s Booking Page
          </Link>
        </div>
      ) : null}
    </article>
  );
}

function ConfirmationSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="h-7 w-64 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-12 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-12 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-12 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-12 rounded bg-zinc-100 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

export default function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10 sm:px-6 lg:py-14 dark:bg-zinc-950">
      <div className="mx-auto max-w-2xl">
        <Suspense fallback={<ConfirmationSkeleton />}>
          <ConfirmationContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
