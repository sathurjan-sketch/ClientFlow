import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Search,
  StickyNote,
} from "lucide-react";
import { BookingRowActions } from "@/components/dashboard/BookingRowActions";
import { NewBookingModal } from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatDateWithDayDDMMYYYY,
  formatUtcTimeInZone,
} from "@/lib/slots";
import {
  buildWhatsAppUrl,
  formatSriLankanPhone,
  getPaymentStatusLabel,
} from "@/lib/sri-lanka";

type BookingFilter =
  | "all"
  | "upcoming"
  | "pending"
  | "completed"
  | "cancelled"
  | "no-show";

function normalizeFilter(raw?: string): BookingFilter {
  if (
    raw === "all" ||
    raw === "pending" ||
    raw === "completed" ||
    raw === "cancelled" ||
    raw === "no-show"
  ) {
    return raw;
  }
  return "upcoming";
}

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "teal",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

const SOURCE_LABELS: Record<string, string> = {
  PUBLIC_LINK: "Public Link",
  MANUAL_PHONE: "Phone",
  WHATSAPP: "WhatsApp",
  WALK_IN: "Walk-In",
};

const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "teal",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
};

const EMPTY_STATE_COPY: Record<
  BookingFilter,
  { title: string; description: string }
> = {
  all: {
    title: "No bookings found",
    description: "Adjust your search or create a new manual booking above.",
  },
  upcoming: {
    title: "No upcoming bookings",
    description:
      "Confirmed or pending appointments scheduled for the future will appear here.",
  },
  pending: {
    title: "No pending bookings",
    description: "Bookings awaiting confirmation will appear here.",
  },
  completed: {
    title: "No completed bookings",
    description: "Sessions marked as completed will be listed here.",
  },
  cancelled: {
    title: "No cancelled bookings",
    description: "Cancelled appointments will be listed here.",
  },
  "no-show": {
    title: "No no-show bookings",
    description: "Appointments marked as no-show will appear here.",
  },
};

function buildBookingsHref(params: {
  filter: BookingFilter;
  q: string;
  serviceId: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("filter", params.filter);
  if (params.q) qs.set("q", params.q);
  if (params.serviceId) qs.set("serviceId", params.serviceId);
  return `/dashboard/bookings?${qs.toString()}`;
}

async function BookingsContent({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; serviceId?: string }>;
}) {
  const [{ filter: rawFilter, q: rawQ, serviceId: rawServiceId }, user] =
    await Promise.all([searchParams, requireCurrentUser()]);

  const filter = normalizeFilter(rawFilter);
  const query = rawQ?.trim() ?? "";
  const serviceFilter = rawServiceId?.trim() ?? "";
  const now = new Date();

  const searchFilterWhere: Prisma.BookingWhereInput = {
    ...(serviceFilter ? { serviceId: serviceFilter } : {}),
    ...(query
      ? {
          OR: [
            { clientName: { contains: query, mode: "insensitive" } },
            { clientPhone: { contains: query, mode: "insensitive" } },
            { clientEmail: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const allWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    ...searchFilterWhere,
  };
  const upcomingWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: { in: ["CONFIRMED", "PENDING"] },
    startTime: { gte: now },
    ...searchFilterWhere,
  };
  const pendingWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: "PENDING",
    ...searchFilterWhere,
  };
  const completedWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: "COMPLETED",
    ...searchFilterWhere,
  };
  const cancelledWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: "CANCELLED",
    ...searchFilterWhere,
  };
  const noShowWhere: Prisma.BookingWhereInput = {
    userId: user.id,
    status: "NO_SHOW",
    ...searchFilterWhere,
  };

  const activeWhere =
    filter === "all"
      ? allWhere
      : filter === "pending"
        ? pendingWhere
        : filter === "completed"
          ? completedWhere
          : filter === "cancelled"
            ? cancelledWhere
            : filter === "no-show"
              ? noShowWhere
              : upcomingWhere;

  const [
    allCount,
    upcomingCount,
    pendingCount,
    completedCount,
    cancelledCount,
    noShowCount,
    bookings,
    services,
    availabilities,
  ] = await Promise.all([
    prisma.booking.count({ where: allWhere }),
    prisma.booking.count({ where: upcomingWhere }),
    prisma.booking.count({ where: pendingWhere }),
    prisma.booking.count({ where: completedWhere }),
    prisma.booking.count({ where: cancelledWhere }),
    prisma.booking.count({ where: noShowWhere }),
    prisma.booking.findMany({
      where: activeWhere,
      include: {
        service: {
          select: {
            id: true,
            title: true,
            durationInMinutes: true,
          },
        },
        payments: {
          orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            amount: true,
            currency: true,
            method: true,
            type: true,
            reference: true,
            notes: true,
            recordedAt: true,
          },
        },
      },
      orderBy: {
        startTime: filter === "upcoming" || filter === "pending" ? "asc" : "desc",
      },
      take: 100,
    }),
    prisma.service.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        maxHorizonDays: true,
        isActive: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: { dayOfWeek: true },
    }),
  ]);

  const activeServices = services.filter((service) => service.isActive);
  const enabledDaysOfWeek = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );

  const tabs: Array<{ key: BookingFilter; label: string; count: number }> = [
    { key: "upcoming", label: "Upcoming", count: upcomingCount },
    { key: "all", label: "All", count: allCount },
    { key: "pending", label: "Pending", count: pendingCount },
    { key: "completed", label: "Completed", count: completedCount },
    { key: "cancelled", label: "Cancelled", count: cancelledCount },
    { key: "no-show", label: "No-Show", count: noShowCount },
  ];

  const emptyState = EMPTY_STATE_COPY[filter];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">
            Bookings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Search clients, manage statuses, reschedule appointments, or record
            manual bookings.
          </p>
        </div>

        <NewBookingModal
          providerId={user.id}
          providerTimezone={user.timezone}
          services={activeServices}
          enabledDaysOfWeek={enabledDaysOfWeek}
          buttonLabel="New Booking"
        />
      </div>

      <Card>
        <CardContent className="p-4">
          <form
            action="/dashboard/bookings"
            method="GET"
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <input type="hidden" name="filter" value={filter} />

            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                aria-label="Search bookings by client name, phone, or email"
                placeholder="Search client name, 077... phone, or email..."
                className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface pl-10 pr-3.5 py-2 text-sm text-heading placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <select
              name="serviceId"
              defaultValue={serviceFilter}
              aria-label="Filter by service"
              className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3.5 py-2 text-sm text-heading focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:w-56"
            >
              <option value="">All Services</option>
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <Button type="submit" variant="primary" size="sm">
                Filter
              </Button>
              {query || serviceFilter ? (
                <Link
                  href={`/dashboard/bookings?filter=${filter}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Clear
                </Link>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <nav
        aria-label="Booking status filters"
        className="flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {tabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <Link
              key={tab.key}
              href={buildBookingsHref({
                filter: tab.key,
                q: query,
                serviceId: serviceFilter,
              })}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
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
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusVariant}>
                          {booking.status.replace("_", "-")}
                        </Badge>
                        <Badge
                          variant={
                            PAYMENT_STATUS_BADGE_VARIANT[
                              booking.paymentStatus
                            ] ?? "outline"
                          }
                        >
                          {getPaymentStatusLabel(booking.paymentStatus)}
                        </Badge>
                        <Badge variant="outline">
                          {SOURCE_LABELS[booking.source] ?? booking.source}
                        </Badge>
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-heading">
                          <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>
                            {formattedDate} &middot; {startLabel} &ndash;{" "}
                            {endLabel}
                          </span>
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

                    <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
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

                      <BookingRowActions
                        providerId={user.id}
                        providerTimezone={user.timezone}
                        nowMs={now.getTime()}
                        booking={{
                          id: booking.id,
                          serviceId: booking.service.id,
                          serviceTitle: booking.service.title,
                          durationInMinutes: booking.service.durationInMinutes,
                          currency: booking.currency,
                          priceSnapshot: booking.priceSnapshot,
                          startTimeIso: booking.startTime.toISOString(),
                          endTimeIso: booking.endTime.toISOString(),
                          status: booking.status,
                          paymentStatus: booking.paymentStatus,
                          source: booking.source,
                          clientName: booking.clientName,
                          clientPhone: booking.clientPhone,
                          clientEmail: booking.clientEmail,
                          clientNotes: booking.clientNotes,
                          manageToken: booking.manageToken,
                          paymentRecords: booking.payments.map((p) => ({
                            id: p.id,
                            amount: p.amount,
                            currency: p.currency,
                            method: p.method,
                            type: p.type,
                            reference: p.reference,
                            notes: p.notes,
                            paidAtLabel: `${formatDateDDMMYYYY(
                              p.recordedAt,
                              user.timezone
                            )} · ${formatUtcTimeInZone(
                              p.recordedAt,
                              user.timezone
                            )}`,
                          })),
                        }}
                      />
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
      <Skeleton className="h-14" />
      <Skeleton className="h-20" />
      <div className="flex gap-2 border-b border-border pb-4">
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-11 w-20" />
        <Skeleton className="h-11 w-24" />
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
  searchParams: Promise<{ filter?: string; q?: string; serviceId?: string }>;
}) {
  return (
    <Suspense fallback={<BookingsSkeleton />}>
      <BookingsContent searchParams={searchParams} />
    </Suspense>
  );
}
