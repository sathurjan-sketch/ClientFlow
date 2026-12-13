"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import {
  anonymizeClientRecordAction,
  type ClientNoteActionState,
  upsertClientNoteAction,
} from "@/actions/crm";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import type { CrmClientRecord } from "@/lib/crm";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { formatDateDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import {
  buildWhatsAppUrl,
  formatSriLankanPhone,
  getPaymentStatusLabel,
  normalizeCurrency,
} from "@/lib/sri-lanka";

type ClientsDirectoryProps = {
  clients: CrmClientRecord[];
  primaryCurrency: string;
  providerTimezone: string;
  initialSearch?: string;
};

type ClientFilter = "all" | "returning" | "upcoming";

const INITIAL_NOTE_STATE: ClientNoteActionState = {
  success: false,
};

const BOOKING_STATUS_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "default",
  CANCELLED: "danger",
  NO_SHOW: "outline",
};

const PAYMENT_STATUS_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "primary",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
};

function getClientInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0]?.slice(0, 2) ?? "CL").toUpperCase();
}

function formatRecordedSpendParts(
  client: Pick<CrmClientRecord, "recordedSpendingLkr" | "recordedSpendingUsd">,
  primaryCurrency: string
): string {
  const parts: string[] = [];
  if (client.recordedSpendingLkr > 0) {
    parts.push(formatPriceFromCents(client.recordedSpendingLkr, "LKR"));
  }
  if (client.recordedSpendingUsd > 0) {
    parts.push(formatPriceFromCents(client.recordedSpendingUsd, "USD"));
  }
  if (parts.length === 0) {
    const primary = normalizeCurrency(primaryCurrency);
    return primary === "USD" ? "$0.00" : "Rs. 0";
  }
  return parts.join(" · ");
}

const PAGE_SIZE = 15;

export function ClientsDirectory({
  clients,
  primaryCurrency,
  providerTimezone,
  initialSearch = "",
}: ClientsDirectoryProps) {
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [filter, setFilter] = useState<ClientFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedContactKey, setSelectedContactKey] = useState<string | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filteredClients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return clients.filter((client) => {
      if (filter === "returning" && !client.isReturning) {
        return false;
      }
      if (filter === "upcoming" && !client.nextBooking) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = [
        client.displayName,
        client.phone,
        client.email,
        client.privateNotes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clients, filter, debouncedSearch]);

  const selectedClient =
    clients.find((client) => client.contactKey === selectedContactKey) ?? null;

  const returningCount = useMemo(
    () => clients.filter((c) => c.isReturning).length,
    [clients]
  );
  const upcomingCount = useMemo(
    () => clients.filter((c) => Boolean(c.nextBooking)).length,
    [clients]
  );

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pagedClients = filteredClients.slice(startIndex, startIndex + PAGE_SIZE);
  const showPagination = filteredClients.length > PAGE_SIZE;

  const tabs = [
    { key: "all", label: "All clients", count: clients.length },
    { key: "returning", label: "Returning", count: returningCount },
    { key: "upcoming", label: "With upcoming", count: upcomingCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search client directory"
            placeholder="Search name, +94 mobile, or email..."
            className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 py-2 text-sm text-heading placeholder:text-muted/80 shadow-[var(--shadow-card)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
        </div>

        <Tabs
          items={tabs}
          activeKey={filter}
          onChange={(key) => {
            setFilter(key as ClientFilter);
            setPage(1);
          }}
          variant="pill"
          ariaLabel="Filter clients"
        />
      </div>

      {filteredClients.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title={
            clients.length === 0
              ? "No client profiles yet"
              : "No matching clients"
          }
          description={
            clients.length === 0
              ? "Clients automatically appear here once their first online or manual booking is created."
              : "Try adjusting your search query or switching filter tabs."
          }
          action={
            clients.length === 0 ? (
              <Link
                href="/dashboard/bookings"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Create Manual Booking
              </Link>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Reset filters
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Email / Phone</TableHead>
                  <TableHead>Total bookings</TableHead>
                  <TableHead>Total spent</TableHead>
                  <TableHead className="text-right">Last booking</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedClients.map((client) => {
                  const formattedPhone = formatSriLankanPhone(client.phone);
                  const spendLabel = formatRecordedSpendParts(
                    client,
                    primaryCurrency
                  );
                  const lastVisitLabel = client.lastVisitIso
                    ? formatDateDDMMYYYY(
                        new Date(client.lastVisitIso),
                        providerTimezone
                      )
                    : "—";

                  return (
                    <TableRow
                      key={client.contactKey}
                      onClick={() => setSelectedContactKey(client.contactKey)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground">
                            {getClientInitials(client.displayName)}
                          </span>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-semibold text-heading">
                              {client.displayName}
                            </span>
                            {client.isReturning ? (
                              <Badge variant="primary">Returning</Badge>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-medium text-heading">
                            {client.email || "No email"}
                          </p>
                          <p className="truncate text-muted tabular-nums">
                            {formattedPhone || "No phone"}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-heading tabular-nums">
                            {client.totalBookings}
                          </span>
                          <p className="text-[11px] text-muted tabular-nums">
                            {client.completedVisits} completed
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap font-semibold text-heading tabular-nums">
                        {spendLabel}
                      </TableCell>

                      <TableCell className="text-right text-xs whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p className="font-medium text-heading tabular-nums">
                            {lastVisitLabel}
                          </p>
                          {client.nextBooking ? (
                            <p className="text-[11px] font-medium text-primary tabular-nums">
                              Next:{" "}
                              {formatDateDDMMYYYY(
                                new Date(client.nextBooking.startTimeIso),
                                providerTimezone
                              )}
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {pagedClients.map((client) => {
              const formattedPhone = formatSriLankanPhone(client.phone);
              const spendLabel = formatRecordedSpendParts(
                client,
                primaryCurrency
              );
              const lastVisitLabel = client.lastVisitIso
                ? formatDateDDMMYYYY(
                    new Date(client.lastVisitIso),
                    providerTimezone
                  )
                : "—";

              return (
                <Card
                  key={client.contactKey}
                  onClick={() => setSelectedContactKey(client.contactKey)}
                  className="cursor-pointer transition-colors hover:border-primary/40"
                >
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground">
                          {getClientInitials(client.displayName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-heading">
                            {client.displayName}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {[formattedPhone || null, client.email]
                              .filter(Boolean)
                              .join(" · ") || "No contact info"}
                          </p>
                        </div>
                      </div>
                      <Badge variant="primary" className="shrink-0 tabular-nums">
                        {client.totalBookings} / {spendLabel}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted">
                      <span className="tabular-nums">
                        Last booking: {lastVisitLabel}
                      </span>
                      {client.nextBooking ? (
                        <span className="inline-flex items-center gap-1 font-medium text-primary tabular-nums">
                          <CalendarClock
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {formatDateDDMMYYYY(
                              new Date(client.nextBooking.startTimeIso),
                              providerTimezone
                            )}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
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
                  {Math.min(startIndex + PAGE_SIZE, filteredClients.length)}
                </strong>{" "}
                of{" "}
                <strong className="font-semibold text-heading">
                  {filteredClients.length}
                </strong>{" "}
                clients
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
        </>
      )}

      {selectedClient ? (
        <ClientProfileDrawer
          key={selectedClient.contactKey}
          client={selectedClient}
          primaryCurrency={primaryCurrency}
          providerTimezone={providerTimezone}
          onClose={() => setSelectedContactKey(null)}
        />
      ) : null}
    </div>
  );
}

function ClientProfileDrawer({
  client,
  primaryCurrency,
  providerTimezone,
  onClose,
}: {
  client: CrmClientRecord;
  primaryCurrency: string;
  providerTimezone: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    upsertClientNoteAction,
    INITIAL_NOTE_STATE
  );
  const [confirmEraseOpen, setConfirmEraseOpen] = useState(false);
  const [eraseFeedback, setEraseFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isErasePending, startEraseTransition] = useTransition();

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  const spendLabel = formatRecordedSpendParts(client, primaryCurrency);
  const isAlreadyAnonymized =
    client.displayName === "Anonymized Client" &&
    !client.phone &&
    !client.email &&
    !client.privateNotes;

  function handleConfirmErase() {
    setEraseFeedback(null);
    startEraseTransition(async () => {
      const res = await anonymizeClientRecordAction(client.contactKey);
      if (!res.success) {
        setEraseFeedback(res);
        setConfirmEraseOpen(false);
        return;
      }
      setConfirmEraseOpen(false);
      router.refresh();
      onClose();
    });
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={client.displayName}
      subtitle={client.isReturning ? "Returning Client" : "Client Profile"}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 divide-x divide-border border-y border-border py-3 text-xs">
          <div className="pr-3">
            <p className="text-muted">Recorded Spend</p>
            <p className="mt-1 text-base font-bold text-heading tabular-nums">
              {spendLabel}
            </p>
          </div>
          <div className="pl-4">
            <p className="text-muted">Bookings / Completed</p>
            <p className="mt-1 text-base font-bold text-heading tabular-nums">
              {client.totalBookings} /{" "}
              <span className="text-success">{client.completedVisits}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {client.phone && client.whatsappOptIn ? (
            <a
              href={buildWhatsAppUrl(
                client.phone,
                `Hi ${client.displayName}, checking in regarding your appointment.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp Client</span>
            </a>
          ) : (
            <Badge variant="outline">
              {client.phone
                ? "WhatsApp notifications disabled"
                : "No mobile on file"}
            </Badge>
          )}

          {client.phone ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{formatSriLankanPhone(client.phone)}</span>
            </span>
          ) : null}
          {client.email ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{client.email}</span>
            </span>
          ) : null}
        </div>

        <form action={formAction} className="space-y-4" noValidate>
          <input type="hidden" name="contactKey" value={client.contactKey} />

          {state.message ? (
            <Alert
              variant={state.success ? "success" : "danger"}
              icon={
                state.success ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : undefined
              }
            >
              {state.message}
            </Alert>
          ) : null}

          <Input
            id="crm-displayName"
            name="displayName"
            type="text"
            label="Display Name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={client.displayName}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="crm-phone"
              name="phone"
              type="tel"
              label="Phone"
              optional
              defaultValue={client.phone ?? ""}
              placeholder="077 123 4567"
            />
            <Input
              id="crm-email"
              name="email"
              type="email"
              label="Email"
              optional
              defaultValue={client.email ?? ""}
              placeholder="client@example.com"
            />
          </div>

          <div>
            <input type="hidden" name="whatsappOptIn" value="false" />
            <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[8px] border border-border bg-surface-elevated/40 p-3">
              <input
                type="checkbox"
                name="whatsappOptIn"
                value="true"
                defaultChecked={client.whatsappOptIn}
                className="mt-1 h-4 w-4 rounded border-border accent-primary focus:ring-primary"
              />
              <span>
                <span className="block text-sm font-medium text-heading">
                  WhatsApp follow-ups allowed
                </span>
                <span className="block text-xs text-muted">
                  Show direct WhatsApp links for this client.
                </span>
              </span>
            </label>
          </div>

          <Textarea
            id="crm-privateNotes"
            name="privateNotes"
            label="Private Provider Notes"
            optional
            rows={3}
            maxLength={2000}
            defaultValue={client.privateNotes ?? ""}
            placeholder="Session preferences or internal notes..."
          />

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" isLoading={isPending}>
              {isPending ? "Saving..." : "Save Profile & Notes"}
            </Button>
          </div>
        </form>

        <section className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-heading">
              Booking History ({client.bookings.length})
            </h3>
            <Link
              href={`/dashboard/bookings?filter=all&q=${encodeURIComponent(
                client.displayName
              )}`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Filter in Bookings
            </Link>
          </div>

          <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface-elevated/35">
            {client.bookings.map((b) => {
              const start = new Date(b.startTimeIso);
              return (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={BOOKING_STATUS_VARIANT[b.status] ?? "default"}
                      >
                        {b.status.replace("_", "-")}
                      </Badge>
                      <Badge
                        variant={
                          PAYMENT_STATUS_VARIANT[b.paymentStatus] ?? "outline"
                        }
                      >
                        {getPaymentStatusLabel(b.paymentStatus)}
                      </Badge>
                    </div>
                    <p className="truncate text-xs font-semibold text-heading">
                      {b.serviceTitle} ({formatDuration(b.durationInMinutes)} &middot;{" "}
                      {formatPriceFromCents(b.priceSnapshot, b.currency)})
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      {formatDateDDMMYYYY(start, providerTimezone)} &middot;{" "}
                      {formatUtcTimeInZone(start, providerTimezone)}
                    </p>
                  </div>

                  <Link
                    href={`/booking/confirmation/${b.id}`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Receipt</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-3 rounded-[10px] border border-danger-border/70 bg-danger-soft/40 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-semibold text-heading">
                PDPA Data Erasure
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                Scrubs client name, phone, email, and private notes while keeping
                accounting totals intact.
              </p>
            </div>
          </div>

          {eraseFeedback && !eraseFeedback.success ? (
            <Alert variant="danger">{eraseFeedback.message}</Alert>
          ) : null}

          {confirmEraseOpen ? (
            <div className="space-y-2.5 rounded-[8px] border border-danger-border bg-surface p-3">
              <p className="text-xs font-medium text-danger">
                Permanently anonymize this client&apos;s personal details?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="danger-soft"
                  size="sm"
                  isLoading={isErasePending}
                  onClick={handleConfirmErase}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isErasePending ? "Erasing..." : "Confirm PDPA Erasure"}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isErasePending}
                  onClick={() => setConfirmEraseOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="danger-soft"
              size="sm"
              disabled={isAlreadyAnonymized}
              onClick={() => setConfirmEraseOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isAlreadyAnonymized
                  ? "Personal Data Already Erased"
                  : "Erase Personal Data (PDPA)"}
              </span>
            </Button>
          )}
        </section>
      </div>
    </Drawer>
  );
}
