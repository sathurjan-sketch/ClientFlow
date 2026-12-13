"use client";

import { useState } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import type { DashboardBookingDetail } from "@/components/dashboard/BookingDetailModal";
import { BookingRowActions } from "@/components/dashboard/BookingRowActions";
import {
  NewBookingModal,
  type ManualBookingServiceOption,
} from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

export type BookingsListRowItem = {
  id: string;
  shortId: string;
  clientName: string;
  formattedPhone: string;
  clientPhone: string | null;
  clientEmail: string | null;
  serviceTitle: string;
  durationLabel: string;
  formattedDate: string;
  formattedDateWithDay: string;
  startLabel: string;
  endLabel: string;
  formattedPrice: string;
  sourceLabel: string;
  status: string;
  statusLabel: string;
  paymentStatus: string;
  paymentStatusLabel: string;
  whatsAppHref: string | null;
  detailPayload: DashboardBookingDetail;
};

type BookingsListViewProps = {
  bookings: BookingsListRowItem[];
  providerId: string;
  providerTimezone: string;
  nowMs: number;
  emptyTitle: string;
  emptyDescription: string;
  activeServices: ManualBookingServiceOption[];
  enabledDaysOfWeek: number[];
  providerSlug: string | null;
};

const PAGE_SIZE = 15;

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "primary",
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

export function BookingsListView({
  bookings,
  providerId,
  providerTimezone,
  nowMs,
  emptyTitle,
  emptyDescription,
  activeServices,
  enabledDaysOfWeek,
  providerSlug,
}: BookingsListViewProps) {
  const [page, setPage] = useState(1);

  if (bookings.length === 0) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
        title={emptyTitle}
        description={emptyDescription}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <NewBookingModal
              providerId={providerId}
              providerTimezone={providerTimezone}
              services={activeServices}
              enabledDaysOfWeek={enabledDaysOfWeek}
              buttonLabel="New booking"
            />
            {providerSlug ? (
              <CopyLinkButton
                path={`/${providerSlug}`}
                label="Copy booking link"
                variant="secondary"
                size="sm"
              />
            ) : null}
          </div>
        }
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(bookings.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = bookings.slice(startIndex, startIndex + PAGE_SIZE);
  const showPagination = bookings.length > PAGE_SIZE;

  return (
    <div className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking ID</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Date &amp; Time</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.map((booking) => (
              <TableRow key={booking.id}>
                <TableCell className="whitespace-nowrap">
                  <span
                    title={booking.id}
                    className="font-mono text-xs font-medium text-muted tabular-nums"
                  >
                    #{booking.shortId}
                  </span>
                </TableCell>

                <TableCell>
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium text-heading">
                      {booking.clientName}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {[booking.formattedPhone || null, booking.clientEmail]
                        .filter(Boolean)
                        .join(" · ") || "No contact info"}
                    </p>
                  </div>
                </TableCell>

                <TableCell>
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium text-heading">
                      {booking.serviceTitle}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {booking.durationLabel} &middot; {booking.sourceLabel}
                    </p>
                  </div>
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  <div className="space-y-0.5">
                    <p className="font-medium text-heading tabular-nums">
                      {booking.formattedDate}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {booking.startLabel} &ndash; {booking.endLabel}
                    </p>
                  </div>
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  <div className="space-y-1">
                    <p className="font-semibold text-heading tabular-nums">
                      {booking.formattedPrice}
                    </p>
                    <Badge
                      variant={
                        PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ??
                        "outline"
                      }
                    >
                      {booking.paymentStatusLabel}
                    </Badge>
                  </div>
                </TableCell>

                <TableCell>
                  <Badge
                    variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}
                  >
                    {booking.statusLabel}
                  </Badge>
                </TableCell>

                <TableCell className="text-right">
                  <BookingRowActions
                    providerId={providerId}
                    providerTimezone={providerTimezone}
                    nowMs={nowMs}
                    compact
                    booking={booking.detailPayload}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="space-y-3 md:hidden">
        {pageItems.map((booking) => (
          <Card key={booking.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-medium text-muted tabular-nums">
                    #{booking.shortId}
                  </span>
                  <Badge
                    variant={STATUS_BADGE_VARIANT[booking.status] ?? "default"}
                  >
                    {booking.statusLabel}
                  </Badge>
                  <Badge
                    variant={
                      PAYMENT_STATUS_BADGE_VARIANT[booking.paymentStatus] ??
                      "outline"
                    }
                  >
                    {booking.paymentStatusLabel}
                  </Badge>
                </div>
                <span className="text-sm font-semibold text-heading tabular-nums">
                  {booking.formattedPrice}
                </span>
              </div>

              <div>
                <p className="text-base font-semibold text-heading">
                  {booking.clientName}
                </p>
                <p className="text-xs text-muted tabular-nums">
                  {booking.serviceTitle} &middot; {booking.durationLabel} &middot;{" "}
                  {booking.sourceLabel}
                </p>
              </div>

              <div className="text-xs font-medium text-heading tabular-nums">
                {booking.formattedDateWithDay} &middot; {booking.startLabel} &ndash;{" "}
                {booking.endLabel}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                {booking.formattedPhone ? (
                  <span className="inline-flex items-center gap-1 text-heading">
                    <Phone
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>{booking.formattedPhone}</span>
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
                {booking.whatsAppHref ? (
                  <a
                    href={booking.whatsAppHref}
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
                  providerId={providerId}
                  providerTimezone={providerTimezone}
                  nowMs={nowMs}
                  booking={booking.detailPayload}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {showPagination ? (
        <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-surface px-4 py-3 text-xs text-muted shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            Showing{" "}
            <strong className="font-semibold text-heading">
              {startIndex + 1}
            </strong>
            &ndash;
            <strong className="font-semibold text-heading">
              {Math.min(startIndex + PAGE_SIZE, bookings.length)}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-heading">
              {bookings.length}
            </strong>{" "}
            bookings
          </p>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </Button>
            <span className="px-2 font-medium text-heading tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
