"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CreditCard, Receipt, Search } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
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
  DEPOSIT: "primary",
  REFUND: "danger",
};

const METHOD_FILTERS = [
  { key: "ALL", label: "All methods" },
  { key: "CASH", label: "Cash" },
  { key: "BANK_TRANSFER", label: "Bank Transfer" },
  { key: "ONLINE_DEPOSIT", label: "Online Deposit" },
  { key: "OTHER", label: "Other" },
] as const;

const TYPE_FILTERS = [
  { key: "ALL", label: "All types" },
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

  const hasFilters =
    Boolean(search.trim()) || methodFilter !== "ALL" || typeFilter !== "ALL";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search payment ledger"
            placeholder="Search client, service, bank slip #, or notes..."
            className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 py-2 text-sm text-heading placeholder:text-muted/80 shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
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
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-white/15 dark:bg-white/[0.04]"
          >
            {TYPE_FILTERS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setMethodFilter("ALL");
                setTypeFilter("ALL");
              }}
            >
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
          title={
            entries.length === 0
              ? "No recorded payments yet"
              : "No matching ledger entries"
          }
          description={
            entries.length === 0
              ? "Use Record Payment above or open a booking to log cash receipts, bank transfers, deposits, or refunds."
              : "Clear one of the active filters or search terms."
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client / booking</TableHead>
                  <TableHead>Type &amp; method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Recorded</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => {
                  const formattedAmount = formatPriceFromCents(
                    entry.amount,
                    entry.currency
                  );
                  const isRefund = entry.type === "REFUND";

                  return (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-heading">
                            {entry.clientName
                              ? `${entry.clientName}${entry.serviceTitle ? ` — ${entry.serviceTitle}` : ""}`
                              : "Standalone Payment"}
                          </p>
                          {entry.bookingId ? (
                            <div className="flex items-center gap-2 text-xs text-muted">
                              {entry.bookingPaymentStatus ? (
                                <span>
                                  {getPaymentStatusLabel(
                                    entry.bookingPaymentStatus
                                  )}
                                </span>
                              ) : null}
                              <Link
                                href={`/dashboard/bookings?filter=all&q=${encodeURIComponent(
                                  entry.clientName ?? ""
                                )}`}
                                className="font-semibold text-primary hover:underline"
                              >
                                View booking
                              </Link>
                            </div>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={TYPE_BADGE_VARIANT[entry.type] ?? "outline"}
                          >
                            {getPaymentEntryTypeLabel(entry.type)}
                          </Badge>
                          <Badge variant="outline">
                            {getPaymentMethodLabel(entry.method)}
                          </Badge>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-muted">
                        {entry.reference ? (
                          <span className="inline-flex items-center gap-1 font-mono text-heading">
                            <Receipt
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                            <span>{entry.reference}</span>
                          </span>
                        ) : entry.notes ? (
                          <span className="line-clamp-1">{entry.notes}</span>
                        ) : (
                          "—"
                        )}
                      </TableCell>

                      <TableCell className="text-xs text-muted tabular-nums whitespace-nowrap">
                        {entry.paidAtLabel}
                      </TableCell>

                      <TableCell className="text-right">
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            isRefund ? "text-danger" : "text-heading"
                          }`}
                        >
                          {isRefund ? `-${formattedAmount}` : formattedAmount}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((entry) => {
              const formattedAmount = formatPriceFromCents(
                entry.amount,
                entry.currency
              );
              const isRefund = entry.type === "REFUND";

              return (
                <Card key={entry.id}>
                  <CardContent className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={TYPE_BADGE_VARIANT[entry.type] ?? "outline"}
                        >
                          {getPaymentEntryTypeLabel(entry.type)}
                        </Badge>
                        <Badge variant="outline">
                          {getPaymentMethodLabel(entry.method)}
                        </Badge>
                      </div>
                      <span
                        className={`text-base font-semibold tabular-nums ${
                          isRefund ? "text-danger" : "text-heading"
                        }`}
                      >
                        {isRefund ? `-${formattedAmount}` : formattedAmount}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-heading">
                      {entry.clientName
                        ? `${entry.clientName}${entry.serviceTitle ? ` — ${entry.serviceTitle}` : ""}`
                        : "Standalone Payment Entry"}
                    </p>

                    <p className="text-xs text-muted tabular-nums">
                      {entry.paidAtLabel}
                      {entry.reference ? ` · Ref: ${entry.reference}` : ""}
                    </p>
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
