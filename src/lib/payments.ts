import type {
  BookingStatus,
  PaymentEntryType,
  PaymentStatus,
} from "@/generated/prisma/client";
import { formatPriceFromCents } from "@/lib/format";
import { normalizeCurrency } from "@/lib/sri-lanka";

export type CurrencyTotals = {
  LKR: number;
  USD: number;
};

export type PaymentSummaryInputRecord = {
  currency: string;
  type: PaymentEntryType;
  amount: number;
};

export type PendingBalanceBookingInput = {
  currency: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  priceSnapshot: number;
  payments: Array<{
    type: PaymentEntryType;
    amount: number;
  }>;
};

export type PaymentLedgerSummary = {
  recordedNet: CurrencyTotals;
  depositsCollected: CurrencyTotals;
  refundsIssued: CurrencyTotals;
  pendingBalance: CurrencyTotals;
};

/**
 * Aggregates recorded cash/bank payments, deposits, refunds, and pending unpaid
 * balances with strict currency isolation (LKR and USD are never summed together).
 */
export function computePaymentLedgerSummary(params: {
  records: PaymentSummaryInputRecord[];
  activeBookings: PendingBalanceBookingInput[];
}): PaymentLedgerSummary {
  const recordedNet: CurrencyTotals = { LKR: 0, USD: 0 };
  const depositsCollected: CurrencyTotals = { LKR: 0, USD: 0 };
  const refundsIssued: CurrencyTotals = { LKR: 0, USD: 0 };
  const pendingBalance: CurrencyTotals = { LKR: 0, USD: 0 };

  for (const record of params.records) {
    const cur = normalizeCurrency(record.currency);
    if (record.type === "REFUND") {
      recordedNet[cur] -= record.amount;
      refundsIssued[cur] += record.amount;
    } else {
      recordedNet[cur] += record.amount;
      if (record.type === "DEPOSIT") {
        depositsCollected[cur] += record.amount;
      }
    }
  }

  for (const booking of params.activeBookings) {
    if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") {
      continue;
    }
    if (
      booking.paymentStatus !== "UNPAID" &&
      booking.paymentStatus !== "DEPOSIT_PAID"
    ) {
      continue;
    }

    let collected = 0;
    let refunded = 0;
    for (const p of booking.payments) {
      if (p.type === "REFUND") {
        refunded += p.amount;
      } else {
        collected += p.amount;
      }
    }
    const netPaid = Math.max(0, collected - refunded);
    const remaining = Math.max(0, booking.priceSnapshot - netPaid);
    if (remaining > 0) {
      const cur = normalizeCurrency(booking.currency);
      pendingBalance[cur] += remaining;
    }
  }

  return {
    recordedNet,
    depositsCollected,
    refundsIssued,
    pendingBalance,
  };
}

export function formatMoneyFromCents(
  cents: number,
  currency: string
): string {
  const code = normalizeCurrency(currency);
  if (!Number.isFinite(cents) || cents === 0) {
    return code === "USD" ? "$0.00" : "Rs. 0";
  }
  if (cents < 0) {
    return `-${formatPriceFromCents(Math.abs(cents), code)}`;
  }
  return formatPriceFromCents(cents, code);
}

/**
 * Formats a primary/secondary currency pair for summary cards without combining
 * minor units across currencies.
 */
export function formatPrimaryAndSecondaryCurrency(
  totals: CurrencyTotals,
  primaryCurrency: string
): { primary: string; secondary: string | null } {
  const primaryCode = normalizeCurrency(primaryCurrency);
  const secondaryCode = primaryCode === "LKR" ? "USD" : "LKR";
  const primaryAmount = totals[primaryCode];
  const secondaryAmount = totals[secondaryCode];

  return {
    primary: formatMoneyFromCents(primaryAmount, primaryCode),
    secondary:
      secondaryAmount !== 0
        ? formatMoneyFromCents(secondaryAmount, secondaryCode)
        : null,
  };
}
