import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Search,
} from "lucide-react";
import { BookingRowActions } from "@/components/dashboard/BookingRowActions";
import { NewBookingModal } from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { Tabs } from "@/components/ui/Tabs";
import type { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatDateWithDayDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
  zonedWallTimeToUtc,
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

type DateRangeFilter = "all" | "today" | "week" | "month";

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

function normalizeRange(raw?: string): DateRangeFilter {
  if (raw === "today" || raw === "week" || raw === "month") {
    return raw;
  }
  return "all";
}

function addDaysToDateKey(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "default",
  CANCELLED: "danger",
  NO_SHOW: "outline",
};

const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "primary",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
};

const SOURCE_LABELS: Record<string, string> = {
  PUBLIC_LINK: "Public link",
  MANUAL_PHONE: "Phone",
  WHATSAPP: "WhatsApp",
  WALK_IN: "Walk-in",
};

const EMPTY_STATE_COPY: Record<
  BookingFilter,
  { title: string; description: string }
> = {
  all: {
    title: "No bookings found",
    description: "Adjust your search filters or record a new booking.",
  },
  upcoming: {
    title: "No upcoming bookings",
    description:
      "Confirmed or pending future appointments will appear here automatically.",
  },
  pending: {
    title: "No pending bookings",
    description: "Bookings awaiting confirmation will appear here.",
  },
  completed: {
    title: "No completed bookings",
    description: "Completed appointments will appear here once finished.",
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
  range: DateRangeFilter;
}): string {
  const qs = new URLSearchParams();
  qs.set("filter", params.filter);
  if (params.q) qs.set("q", params.q);
  if (params.serviceId) qs.set("serviceId", params.serviceId);
  if (params.range !== "all") qs.set("range", params.range);
  return `/dashboard/bookings?${qs.toString()}`;
}

async function BookingsContent({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    q?: string;
    serviceId?: string;
    range?: string;
  }>;
}) {
  const [
    { filter: rawFilter, q: rawQ, serviceId: rawServiceId, range: rawRange },
    user,
  ] = await Promise.all([searchParams, requireCurrentUser()]);

  const filter = normalizeFilter(rawFilter);
  const query = rawQ?.trim() ?? "";
  const serviceFilter = rawServiceId?.trim() ?? "";
  const rangeFilter = normalizeRange(rawRange);
  const now = new Date();
  const todayStr = formatDateYYYYMMDDInZone(now, user.timezone);

  let dateRangeWhere: Prisma.DateTimeFilter | undefined;
  if (rangeFilter === "today") {
    const startUtc = zonedWallTimeToUtc(todayStr, "00:00", user.timezone);
    const endUtc = zonedWallTimeToUtc(
      addDaysToDateKey(todayStr, 1),
      "00:00",
      user.timezone
    );
    dateRangeWhere = { gte: startUtc, lt: endUtc };
  } else if (rangeFilter === "week") {
    const startUtc = zonedWallTimeToUtc(todayStr, "00:00", user.timezone);
    const endUtc = zonedWallTimeToUtc(
      addDaysToDateKey(todayStr, 7),
      "00:00",
      user.timezone
    );
    dateRangeWhere = { gte: startUtc, lt: endUtc };
  } else if (rangeFilter === "month") {
    const [y, m] = todayStr.split("-").map(Number);
    const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
    const nextMonthYear = m === 12 ? y + 1 : y;
    const nextMonthNum = m === 12 ? 1 : m + 1;
    const monthEnd = `${nextMonthYear}-${String(nextMonthNum).padStart(
      2,
      "0"
    )}-01`;
    dateRangeWhere = {
      gte: zonedWallTimeToUtc(monthStart, "00:00", user.timezone),
      lt: zonedWallTimeToUtc(monthEnd, "00:00", user.timezone),
    };
  }

  const searchFilterWhere: Prisma.BookingWhereInput = {
    ...(serviceFilter ? { serviceId: serviceFilter } : {}),
    ...(dateRangeWhere ? { startTime: dateRangeWhere } : {}),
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
    ...(dateRangeWhere
      ? {
          AND: [
            { startTime: { gte: now } },
            { startTime: dateRangeWhere },
          ],
        }
      : { startTime: { gte: now } }),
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
    statusGroups,
    upcomingCount,
    bookings,
    services,
    availabilities,
  ] = await Promise.all([
    prisma.booking.groupBy({
      by: ["status"],
      where: allWhere,
      _count: { _all: true },
    }),
    prisma.booking.count({ where: upcomingWhere }),
    prisma.booking.findMany({
      where: activeWhere,
      select: {
        id: true,
        startTime: true,
        endTime: true,
        status: true,
        paymentStatus: true,
        source: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        clientNotes: true,
        currency: true,
        priceSnapshot: true,
        manageToken: true,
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

  const countByStatus = new Map(
    statusGroups.map((group) => [group.status, group._count._all])
  );
  const pendingCount = countByStatus.get("PENDING") ?? 0;
  const completedCount = countByStatus.get("COMPLETED") ?? 0;
  const cancelledCount = countByStatus.get("CANCELLED") ?? 0;
  const noShowCount = countByStatus.get("NO_SHOW") ?? 0;
  const allCount =
    (countByStatus.get("CONFIRMED") ?? 0) +
    pendingCount +
    completedCount +
    cancelledCount +
    noShowCount;

  const activeServices = services.filter((service) => service.isActive);
  const enabledDaysOfWeek = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );

  const tabItems = [
    {
      key: "upcoming",
      label: "Upcoming",
      count: upcomingCount,
      href: buildBookingsHref({
        filter: "upcoming",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
    {
      key: "all",
      label: "All",
      count: allCount,
      href: buildBookingsHref({
        filter: "all",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
    {
      key: "pending",
      label: "Pending",
      count: pendingCount,
      href: buildBookingsHref({
        filter: "pending",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
    {
      key: "completed",
      label: "Completed",
      count: completedCount,
      href: buildBookingsHref({
        filter: "completed",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
    {
      key: "cancelled",
      label: "Cancelled",
      count: cancelledCount,
      href: buildBookingsHref({
        filter: "cancelled",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
    {
      key: "no-show",
      label: "No-show",
      count: noShowCount,
      href: buildBookingsHref({
        filter: "no-show",
        q: query,
        serviceId: serviceFilter,
        range: rangeFilter,
      }),
    },
  ];

  const emptyState = EMPTY_STATE_COPY[filter];
  const hasFilters = Boolean(query || serviceFilter || rangeFilter !== "all");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            Bookings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage client appointments, statuses, reschedules, and walk-ins.
          </p>
        </div>

        <NewBookingModal
          providerId={user.id}
          providerTimezone={user.timezone}
          services={activeServices}
          enabledDaysOfWeek={enabledDaysOfWeek}
          buttonLabel="New booking"
        />
      </div>

      <form
        action="/dashboard/bookings"
        method="GET"
        className="flex flex-col gap-2.5 lg:flex-row lg:items-center"
      >
        <input type="hidden" name="filter" value={filter} />

        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Search clients or appointments"
            placeholder="Search clients or appointments..."
            className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 py-2 text-sm text-heading placeholder:text-muted/80 shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            name="serviceId"
            defaultValue={serviceFilter}
            aria-label="Filter by service"
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
          >
            <option value="">All services</option>
            {services.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.title}
              </option>
            ))}
          </select>

          <select
            name="range"
            defaultValue={rangeFilter}
            aria-label="Filter by date range"
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="week">Next 7 days</option>
            <option value="month">This month</option>
          </select>

          <Button type="submit" variant="secondary" size="sm">
            Apply
          </Button>

          {hasFilters ? (
            <Link
              href={`/dashboard/bookings?filter=${filter}`}
              className="inline-flex min-h-[40px] items-center px-2 text-xs font-semibold text-primary hover:underline"
            >
              Reset
            </Link>
          ) : null}
        </div>
      </form>

      <Tabs
        items={tabItems}
        activeKey={filter}
        variant="underline"
        ariaLabel="Booking status filters"
      />

      {bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
          title={emptyState.title}
          description={emptyState.description}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <NewBookingModal
                providerId={user.id}
                providerTimezone={user.timezone}
                services={activeServices}
                enabledDaysOfWeek={enabledDaysOfWeek}
                buttonLabel="New booking"
              />
              {user.slug ? (
                <CopyLinkButton
                  path={`/${user.slug}`}
                  label="Copy booking link"
                  variant="secondary"
                  size="sm"
                />
              ) : null}
            </div>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client / service</TableHead>
                  <TableHead>Appointment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking) => {
                  const formattedDate = formatDateDDMMYYYY(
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
                  const formattedPrice = formatPriceFromCents(
                    booking.priceSnapshot,
                    booking.currency
                  );
                  const formattedPhone = formatSriLankanPhone(
                    booking.clientPhone
                  );

                  const detailPayload = {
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
                  };

                  return (
                    <TableRow key={booking.id}>
                      <TableCell>
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-heading">
                            {booking.clientName}
                          </p>
                          <p className="text-xs text-muted">
                            {booking.service.title} &middot;{" "}
                            {formatDuration(booking.service.durationInMinutes)}{" "}
                            &middot;{" "}
                            <span className="font-medium text-heading tabular-nums">
                              {formattedPrice}
                            </span>
                          </p>
                          <p className="text-xs text-muted">
                            {[formattedPhone || null, booking.clientEmail]
                              .filter(Boolean)
                              .join(" · ") || "No contact info"}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-0.5 whitespace-nowrap">
                          <p className="font-medium text-heading tabular-nums">
                            {formattedDate}
                          </p>
                          <p className="text-xs text-muted tabular-nums">
                            {startLabel} &ndash; {endLabel}
                          </p>
                          <p className="text-[11px] text-muted">
                            {SOURCE_LABELS[booking.source] ?? booking.source}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={
                            STATUS_BADGE_VARIANT[booking.status] ?? "default"
                          }
                        >
                          {booking.status === "NO_SHOW"
                            ? "No-show"
                            : booking.status.charAt(0) +
                              booking.status.slice(1).toLowerCase()}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={
                            PAYMENT_STATUS_BADGE_VARIANT[
                              booking.paymentStatus
                            ] ?? "outline"
                          }
                        >
                          {getPaymentStatusLabel(booking.paymentStatus)}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right">
                        <BookingRowActions
                          providerId={user.id}
                          providerTimezone={user.timezone}
                          nowMs={now.getTime()}
                          compact
                          booking={detailPayload}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 md:hidden">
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
              const formattedPrice = formatPriceFromCents(
                booking.priceSnapshot,
                booking.currency
              );
              const formattedPhone = formatSriLankanPhone(booking.clientPhone);

              return (
                <Card key={booking.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            STATUS_BADGE_VARIANT[booking.status] ?? "default"
                          }
                        >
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
                      </div>
                      <span className="text-xs font-medium text-muted">
                        {SOURCE_LABELS[booking.source] ?? booking.source}
                      </span>
                    </div>

                    <div>
                      <p className="text-base font-semibold text-heading">
                        {booking.clientName}
                      </p>
                      <p className="text-xs text-muted tabular-nums">
                        {booking.service.title} &middot;{" "}
                        {formatDuration(booking.service.durationInMinutes)}{" "}
                        &middot; {formattedPrice}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-medium text-heading tabular-nums">
                      <Clock
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        {formattedDate} &middot; {startLabel} &ndash; {endLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                      {formattedPhone ? (
                        <span className="inline-flex items-center gap-1 text-heading">
                          <Phone
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>{formattedPhone}</span>
                        </span>
                      ) : null}
                      {booking.clientEmail ? (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{booking.clientEmail}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      {booking.clientPhone ? (
                        <a
                          href={buildWhatsAppUrl(
                            booking.clientPhone,
                            `Hi ${booking.clientName}, regarding your ${booking.service.title} appointment on ${formattedDate} at ${startLabel}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-heading hover:bg-surface-elevated"
                        >
                          <MessageCircle
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>WhatsApp</span>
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
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function BookingsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
      <Skeleton className="h-64" />
    </div>
  );
}

export default function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    q?: string;
    serviceId?: string;
    range?: string;
  }>;
}) {
  return (
    <Suspense fallback={<BookingsSkeleton />}>
      <BookingsContent searchParams={searchParams} />
    </Suspense>
  );
}
