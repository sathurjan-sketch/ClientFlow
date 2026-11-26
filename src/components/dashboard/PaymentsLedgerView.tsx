"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CreditCard, Receipt, Search } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatPriceFromCents } from "@/lib/format";
import {
  getPaymentEntryTypeLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/lib/sri-lanka";

export type LedgerEntryItem = {
  id: string;
  bookingId: string | null;
  amount: number;
  currency: string;
  method: string;
  type: string;
  reference: string | null;
  notes: string | null;
  paidAtLabel: string;
  clientName: string | null;
  serviceTitle: string | null;
  bookingPaymentStatus: string | null;
};

type PaymentsLedgerViewProps = {
  entries: LedgerEntryItem[];
};

const TYPE_BADGE_VARIANT: Record<string, BadgeVariant> = {
  PAYMENT: "success",
  DEPOSIT: "teal",
  REFUND: "danger",
};

const METHOD_FILTERS = [
  { key: "ALL", label: "All Methods" },
  { key: "CASH", label: "Cash" },
  { key: "BANK_TRANSFER", label: "Bank Transfer" },
  { key: "ONLINE_DEPOSIT", label: "Online Deposit" },
  { key: "OTHER", label: "Other" },
] as const;

const TYPE_FILTERS = [
  { key: "ALL", label: "All Types" },
  { key: "PAYMENT", label: "Payments" },
  { key: "DEPOSIT", label: "Deposits" },
  { key: "REFUND", label: "Refunds" },
] as const;

export function PaymentsLedgerView({ entries }: PaymentsLedgerViewProps) {
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (methodFilter !== "ALL" && entry.method !== methodFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && entry.type !== typeFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = [
        entry.clientName,
        entry.serviceTitle,
        entry.reference,
        entry.notes,
        entry.bookingId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, methodFilter, typeFilter, search]);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search payment ledger"
              placeholder="Search client, service, bank slip #, or notes..."
              className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface pl-10 pr-3.5 py-2 text-sm text-heading placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3.5 py-2 text-sm text-heading focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {METHOD_FILTERS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by payment entry type"
            className="min-h-[44px] rounded-[10px] border border-border bg-surface px-3.5 py-2 text-sm text-heading focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {TYPE_FILTERS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" aria-hidden="true" />}
          title={
            entries.length === 0
              ? "No recorded payments yet"
              : "No matching ledger entries"
          }
          description={
            entries.length === 0
              ? "Click Record Payment above or open any booking to log cash payments, bank transfers, deposits, or refunds."
              : "Try clearing one of the filters or search terms."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-border">
            {filtered.map((entry) => {
              const formattedAmount = formatPriceFromCents(
                entry.amount,
                entry.currency
              );
              const isRefund = entry.type === "REFUND";

              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-elevated/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={TYPE_BADGE_VARIANT[entry.type] ?? "outline"}>
                        {getPaymentEntryTypeLabel(entry.type)}
                      </Badge>
                      <Badge variant="outline">
                        {getPaymentMethodLabel(entry.method)}
                      </Badge>
                      <span className="text-xs text-muted">{entry.paidAtLabel}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="text-sm font-semibold text-heading">
                        {entry.clientName
                          ? `${entry.clientName}${entry.serviceTitle ? ` — ${entry.serviceTitle}` : ""}`
                          : "Standalone Payment Entry"}
                      </p>
                      {entry.bookingPaymentStatus ? (
                        <span className="text-xs text-muted">
                          ({getPaymentStatusLabel(entry.bookingPaymentStatus)})
                        </span>
                      ) : null}
                    </div>

                    {entry.reference || entry.notes ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        {entry.reference ? (
                          <span className="inline-flex items-center gap-1 font-mono text-heading">
                            <Receipt className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            <span>Ref: {entry.reference}</span>
                          </span>
                        ) : null}
                        {entry.notes ? <span>{entry.notes}</span> : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <p
                      className={`text-base font-semibold tabular-nums ${
                        isRefund ? "text-danger" : "text-heading"
                      }`}
                    >
                      {isRefund ? `-${formattedAmount}` : formattedAmount}
                    </p>
                    {entry.bookingId ? (
                      <Link
                        href={`/dashboard/bookings?filter=all&q=${encodeURIComponent(
                          entry.clientName ?? ""
                        )}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        View booking
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
