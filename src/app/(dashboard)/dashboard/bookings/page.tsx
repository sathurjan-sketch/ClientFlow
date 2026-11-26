import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  StickyNote,
} from "lucide-react";
import { BookingRowActions } from "@/components/dashboard/BookingRowActions";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import { buildWhatsAppUrl, formatSriLankanPhone } from "@/lib/sri-lanka";

type BookingFilter = "upcoming" | "past" | "cancelled";

function normalizeFilter(raw?: string): BookingFilter {
  if (raw === "past" || raw === "cancelled") {
    return raw;
  }
  return "upcoming";
}

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  CANCELLED: "danger",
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
              currency: true,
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
        className="flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {tabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/dashboard/bookings?filter=${tab.key}`}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "border border-border bg-surface text-heading hover:bg-surface-elevated"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isActive
                    ? "bg-black/15 text-primary-foreground"
                    : "bg-surface-elevated text-muted"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      {bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="h-6 w-6" aria-hidden="true" />}
          title={emptyState.title}
          description={emptyState.description}
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const formattedDate = formatDateWithDayDDMMYYYY(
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
            const statusVariant =
              STATUS_BADGE_VARIANT[booking.status] ?? "success";
            const formattedPrice = formatPriceFromCents(
              booking.priceSnapshot,
              booking.currency
            );
            const formattedPhone = formatSriLankanPhone(booking.clientPhone);

            return (
              <Card key={booking.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Badge variant={statusVariant}>{booking.status}</Badge>
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-heading">
                          <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>
                            {formattedDate} &middot; {startLabel} &ndash;{" "}
                            {endLabel}
                          </span>
                        </span>
                        <span className="text-xs text-muted">
                          ({user.timezone})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="teal">{booking.service.title}</Badge>
                        <span className="text-xs font-medium text-muted">
                          {formatDuration(booking.service.durationInMinutes)}{" "}
                          &middot; {formattedPrice}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                        <span className="font-semibold text-heading">
                          {booking.clientName}
                        </span>

                        {formattedPhone ? (
                          <span className="inline-flex items-center gap-1.5 text-heading">
                            <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            <span>{formattedPhone}</span>
                          </span>
                        ) : null}

                        {booking.clientEmail ? (
                          <a
                            href={`mailto:${booking.clientEmail}`}
                            className="inline-flex items-center gap-1.5 text-primary transition-colors hover:underline"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{booking.clientEmail}</span>
                          </a>
                        ) : null}
                      </div>

                      {booking.clientNotes ? (
                        <div className="flex items-start gap-2 rounded-[10px] border border-border bg-surface-elevated/60 px-3.5 py-2.5 text-xs text-heading">
                          <StickyNote
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted"
                            aria-hidden="true"
                          />
                          <p className="leading-relaxed">{booking.clientNotes}</p>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      {booking.clientPhone ? (
                        <a
                          href={buildWhatsAppUrl(
                            booking.clientPhone,
                            `Hi ${booking.clientName}, regarding your ${booking.service.title} appointment on ${formattedDate} at ${startLabel}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          <MessageCircle
                            className="h-4 w-4 text-primary"
                            aria-hidden="true"
                          />
                          <span>WhatsApp Client</span>
                        </a>
                      ) : null}

                      {filter === "upcoming" ? (
                        <BookingRowActions
                          bookingId={booking.id}
                          clientName={booking.clientName}
                        />
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BookingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-border pb-4">
        <Skeleton className="h-11 w-32" />
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-11 w-28" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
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
        <h1 className="text-2xl font-semibold tracking-tight text-heading">
          Bookings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Review upcoming appointments, past sessions, and cancelled bookings.
        </p>
      </div>

      <Suspense fallback={<BookingsSkeleton />}>
        <BookingsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
