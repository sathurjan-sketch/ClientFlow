import { Suspense } from "react";
import { ArrowDownLeft, Clock, Landmark, Wallet } from "lucide-react";
import {
  PaymentsLedgerView,
  type LedgerEntryItem,
} from "@/components/dashboard/PaymentsLedgerView";
import {
  RecordPaymentModal,
  type PaymentBookingOption,
} from "@/components/dashboard/RecordPaymentModal";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import {
  computePaymentLedgerSummary,
  type CurrencyTotals,
  formatPrimaryAndSecondaryCurrency,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
} from "@/lib/slots";
import { normalizeCurrency } from "@/lib/sri-lanka";

function shiftDateKey(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

async function PaymentsContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const todayDateStr = formatDateYYYYMMDDInZone(now, user.timezone);
  const sevenDaysAgoStr = shiftDateKey(todayDateStr, -6);
  const thirtyDaysAgoStr = shiftDateKey(todayDateStr, -29);
  const monthPrefix = todayDateStr.slice(0, 7);

  const [records, bookings] = await Promise.all([
    prisma.paymentRecord.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        bookingId: true,
        amount: true,
        currency: true,
        method: true,
        type: true,
        reference: true,
        notes: true,
        recordedAt: true,
        booking: {
          select: {
            id: true,
            clientName: true,
            paymentStatus: true,
            service: {
              select: {
                title: true,
              },
            },
          },
        },
      },
      orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
      take: 300,
    }),
    prisma.booking.findMany({
      where: {
        userId: user.id,
        status: { not: "CANCELLED" },
      },
      select: {
        id: true,
        clientName: true,
        startTime: true,
        currency: true,
        priceSnapshot: true,
        status: true,
        paymentStatus: true,
        service: {
          select: {
            title: true,
          },
        },
        payments: {
          select: {
            type: true,
            amount: true,
          },
        },
      },
      orderBy: { startTime: "desc" },
      take: 150,
    }),
  ]);

  const summary = computePaymentLedgerSummary({
    records: records.map((r) => ({
      currency: r.currency,
      type: r.type,
      amount: r.amount,
    })),
    activeBookings: bookings,
  });

  const paidCollected: CurrencyTotals = { LKR: 0, USD: 0 };
  for (const record of records) {
    if (record.type !== "REFUND") {
      const cur = normalizeCurrency(record.currency);
      paidCollected[cur] += record.amount;
    }
  }

  const recordedFormatted = formatPrimaryAndSecondaryCurrency(
    summary.recordedNet,
    user.currency
  );
  const paidFormatted = formatPrimaryAndSecondaryCurrency(
    paidCollected,
    user.currency
  );
  const depositsFormatted = formatPrimaryAndSecondaryCurrency(
    summary.depositsCollected,
    user.currency
  );
  const pendingFormatted = formatPrimaryAndSecondaryCurrency(
    summary.pendingBalance,
    user.currency
  );
  const refundsFormatted = formatPrimaryAndSecondaryCurrency(
    summary.refundsIssued,
    user.currency
  );

  const ledgerEntries: LedgerEntryItem[] = records.map((record) => ({
    id: record.id,
    bookingId: record.bookingId,
    amount: record.amount,
    currency: record.currency,
    method: record.method,
    type: record.type,
    reference: record.reference,
    notes: record.notes,
    recordedDateStr: formatDateYYYYMMDDInZone(record.recordedAt, user.timezone),
    paidAtLabel: `${formatDateDDMMYYYY(
      record.recordedAt,
      user.timezone
    )} · ${formatUtcTimeInZone(record.recordedAt, user.timezone)}`,
    clientName: record.booking?.clientName ?? null,
    serviceTitle: record.booking?.service.title ?? null,
    bookingPaymentStatus: record.booking?.paymentStatus ?? null,
  }));

  const bookingOptions: PaymentBookingOption[] = bookings.map((booking) => {
    let collected = 0;
    let refunded = 0;
    for (const p of booking.payments) {
      if (p.type === "REFUND") {
        refunded += p.amount;
      } else {
        collected += p.amount;
      }
    }
    return {
      id: booking.id,
      clientName: booking.clientName,
      serviceTitle: booking.service.title,
      currency: booking.currency,
      priceSnapshot: booking.priceSnapshot,
      paidNetCents: Math.max(0, collected - refunded),
      startLabel: formatDateDDMMYYYY(booking.startTime, user.timezone),
      paymentStatus: booking.paymentStatus,
    };
  });

  const summaryCards = [
    {
      label: "Total revenue",
      value: recordedFormatted.primary,
      secondary: recordedFormatted.secondary,
      hint: "Payments + deposits minus refunds",
      icon: Wallet,
      iconTone: "bg-success-soft text-success",
    },
    {
      label: "Paid payments",
      value: paidFormatted.primary,
      secondary: paidFormatted.secondary,
      hint: `Includes ${depositsFormatted.primary} in deposits`,
      icon: Landmark,
      iconTone: "bg-primary-soft text-primary",
    },
    {
      label: "Pending payments",
      value: pendingFormatted.primary,
      secondary: pendingFormatted.secondary,
      hint: "Uncollected fees on active bookings",
      icon: Clock,
      iconTone: "bg-warning-soft text-warning",
    },
    {
      label: "Refunds",
      value: refundsFormatted.primary,
      secondary: refundsFormatted.secondary,
      hint: "Total logged refunds",
      icon: ArrowDownLeft,
      iconTone: "bg-danger-soft text-danger",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
              Payments
            </h1>
            <Badge variant="primary">{user.currency}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Log cash payments, bank transfers, advance deposits, and refunds.
          </p>
        </div>

        <RecordPaymentModal
          defaultCurrency={user.currency}
          bookingOptions={bookingOptions}
        />
      </div>

      <section
        aria-label="Payment ledger summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[12.5px] font-medium text-muted">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${card.iconTone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2.5 text-[30px] font-bold leading-none tracking-[-0.025em] text-heading tabular-nums sm:text-[32px]">
                  {card.value}
                </p>
                {card.secondary ? (
                  <p className="mt-1.5 text-xs font-medium text-primary tabular-nums">
                    + {card.secondary}
                  </p>
                ) : null}
                <p className="mt-1.5 text-[12px] text-muted">{card.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <PaymentsLedgerView
        entries={ledgerEntries}
        todayDateStr={todayDateStr}
        sevenDaysAgoStr={sevenDaysAgoStr}
        thirtyDaysAgoStr={thirtyDaysAgoStr}
        monthPrefix={monthPrefix}
      />
    </div>
  );
}

function PaymentsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-10" />
      <Skeleton className="h-64" />
    </div>
  );
}

export default function DashboardPaymentsPage() {
  return (
    <Suspense fallback={<PaymentsSkeleton />}>
      <PaymentsContent />
    </Suspense>
  );
}
