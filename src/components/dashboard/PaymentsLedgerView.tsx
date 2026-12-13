"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Receipt,
  Search,
} from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Drawer } from "@/components/ui/Drawer";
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
  recordedDateStr: string;
  paidAtLabel: string;
  clientName: string | null;
  serviceTitle: string | null;
  bookingPaymentStatus: string | null;
};

type DateRangeFilter = "ALL" | "TODAY" | "7D" | "30D" | "MONTH";

type PaymentsLedgerViewProps = {
  entries: LedgerEntryItem[];
  todayDateStr: string;
  sevenDaysAgoStr: string;
  thirtyDaysAgoStr: string;
  monthPrefix: string;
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

const DATE_FILTERS: ReadonlyArray<{ key: DateRangeFilter; label: string }> = [
  { key: "ALL", label: "All dates" },
  { key: "TODAY", label: "Today" },
  { key: "7D", label: "Last 7 days" },
  { key: "30D", label: "Last 30 days" },
  { key: "MONTH", label: "This month" },
];

function sanitizeCsvCell(
  raw: string | number | boolean | null | undefined
): string {
  let value = raw === null || raw === undefined ? "" : String(raw);
  if (/^[=+\-@\t\r]/.test(value)) {
    value = `'${value}`;
  }
  return `"${value.replace(/"/g, '""')}"`;
}

export function PaymentsLedgerView({
  entries,
  todayDateStr,
  sevenDaysAgoStr,
  thirtyDaysAgoStr,
  monthPrefix,
}: PaymentsLedgerViewProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>("ALL");
  const [selectedEntry, setSelectedEntry] = useState<LedgerEntryItem | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (methodFilter !== "ALL" && entry.method !== methodFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && entry.type !== typeFilter) {
        return false;
      }
      if (dateFilter === "TODAY" && entry.recordedDateStr !== todayDateStr) {
        return false;
      }
      if (dateFilter === "7D" && entry.recordedDateStr < sevenDaysAgoStr) {
        return false;
      }
      if (dateFilter === "30D" && entry.recordedDateStr < thirtyDaysAgoStr) {
        return false;
      }
      if (
        dateFilter === "MONTH" &&
        !entry.recordedDateStr.startsWith(monthPrefix)
      ) {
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
        entry.id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    entries,
    methodFilter,
    typeFilter,
    dateFilter,
    debouncedSearch,
    todayDateStr,
    sevenDaysAgoStr,
    thirtyDaysAgoStr,
    monthPrefix,
  ]);

  const hasFilters =
    Boolean(search.trim()) ||
    methodFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    dateFilter !== "ALL";

  function handleExportCsv() {
    if (filtered.length === 0) return;

    const header = [
      "Entry ID",
      "Recorded At",
      "Client",
      "Service",
      "Type",
      "Method",
      "Currency",
      "Amount",
      "Reference",
      "Notes",
      "Booking ID",
    ]
      .map(sanitizeCsvCell)
      .join(",");

    const rows = filtered.map((entry) => {
      const formattedAmount = formatPriceFromCents(entry.amount, entry.currency);
      const signedAmount =
        entry.type === "REFUND" ? `-${formattedAmount}` : formattedAmount;
      return [
        entry.id,
        entry.paidAtLabel,
        entry.clientName ?? "Standalone Payment",
        entry.serviceTitle ?? "",
        getPaymentEntryTypeLabel(entry.type),
        getPaymentMethodLabel(entry.method),
        entry.currency,
        signedAmount,
        entry.reference ?? "",
        entry.notes ?? "",
        entry.bookingId ?? "",
      ]
        .map(sanitizeCsvCell)
        .join(",");
    });

    const csv = [header, ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "clientflow-payments.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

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
            className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 py-2 text-sm text-heading placeholder:text-muted/80 shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateRangeFilter)}
            aria-label="Filter by date range"
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          >
            {DATE_FILTERS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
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
            className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          >
            {TYPE_FILTERS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setMethodFilter("ALL");
                setTypeFilter("ALL");
                setDateFilter("ALL");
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
                  <TableHead className="text-right">Details</TableHead>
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
                    <TableRow
                      key={entry.id}
                      onClick={() => setSelectedEntry(entry)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-heading">
                            {entry.clientName
                              ? `${entry.clientName}${entry.serviceTitle ? ` — ${entry.serviceTitle}` : ""}`
                              : "Standalone Payment"}
                          </p>
                          {entry.bookingId ? (
                            <p className="text-xs text-muted">
                              {entry.bookingPaymentStatus
                                ? getPaymentStatusLabel(
                                    entry.bookingPaymentStatus
                                  )
                                : "Linked booking"}
                            </p>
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

                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedEntry(entry)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View</span>
                        </Button>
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
                <Card
                  key={entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className="cursor-pointer transition-colors hover:border-primary/40"
                >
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

      {selectedEntry ? (
        <Drawer
          open
          onClose={() => setSelectedEntry(null)}
          title={
            selectedEntry.type === "REFUND"
              ? `-${formatPriceFromCents(
                  selectedEntry.amount,
                  selectedEntry.currency
                )}`
              : formatPriceFromCents(
                  selectedEntry.amount,
                  selectedEntry.currency
                )
          }
          subtitle={getPaymentEntryTypeLabel(selectedEntry.type)}
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={TYPE_BADGE_VARIANT[selectedEntry.type] ?? "outline"}
              >
                {getPaymentEntryTypeLabel(selectedEntry.type)}
              </Badge>
              <Badge variant="outline">
                {getPaymentMethodLabel(selectedEntry.method)}
              </Badge>
              {selectedEntry.bookingPaymentStatus ? (
                <Badge variant="primary">
                  {getPaymentStatusLabel(selectedEntry.bookingPaymentStatus)}
                </Badge>
              ) : null}
            </div>

            <dl className="divide-y divide-border border-y border-border text-sm">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted">Entry ID</dt>
                <dd className="font-mono text-xs text-heading tabular-nums">
                  {selectedEntry.id}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted">Recorded at</dt>
                <dd className="font-medium text-heading tabular-nums">
                  {selectedEntry.paidAtLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted">Client</dt>
                <dd className="font-medium text-heading">
                  {selectedEntry.clientName ?? "Standalone entry"}
                </dd>
              </div>
              {selectedEntry.serviceTitle ? (
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-muted">Service</dt>
                  <dd className="font-medium text-heading">
                    {selectedEntry.serviceTitle}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted">Reference / slip #</dt>
                <dd className="font-mono text-xs text-heading">
                  {selectedEntry.reference || "—"}
                </dd>
              </div>
              {selectedEntry.notes ? (
                <div className="space-y-1 py-3">
                  <dt className="text-muted">Notes</dt>
                  <dd className="text-xs leading-relaxed text-heading">
                    {selectedEntry.notes}
                  </dd>
                </div>
              ) : null}
            </dl>

            {selectedEntry.bookingId ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/dashboard/bookings?filter=all&q=${encodeURIComponent(
                    selectedEntry.clientName ?? ""
                  )}`}
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <span>Open in Bookings</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href={`/booking/confirmation/${selectedEntry.bookingId}`}
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  <span>View Receipt</span>
                </Link>
              </div>
            ) : null}
          </div>
        </Drawer>
      ) : null}
    </div>
  );
}
