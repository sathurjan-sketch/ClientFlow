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
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  Search,
  ShieldAlert,
  StickyNote,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  anonymizeClientRecordAction,
  type ClientNoteActionState,
  upsertClientNoteAction,
} from "@/actions/crm";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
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
};

type ClientFilter = "all" | "returning" | "upcoming";

const INITIAL_NOTE_STATE: ClientNoteActionState = {
  success: false,
};

const BOOKING_STATUS_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "teal",
  CANCELLED: "danger",
  NO_SHOW: "default",
};

const PAYMENT_STATUS_VARIANT: Record<string, BadgeVariant> = {
  PAID: "success",
  DEPOSIT_PAID: "teal",
  UNPAID: "warning",
  REFUND_PENDING: "danger",
  REFUNDED: "default",
};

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

export function ClientsDirectory({
  clients,
  primaryCurrency,
  providerTimezone,
}: ClientsDirectoryProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("all");
  const [selectedContactKey, setSelectedContactKey] = useState<string | null>(
    null
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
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
  }, [clients, filter, search]);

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

  const tabs: Array<{ key: ClientFilter; label: string; count: number }> = [
    { key: "all", label: "All Clients", count: clients.length },
    { key: "returning", label: "Returning", count: returningCount },
    { key: "upcoming", label: "With Upcoming", count: upcomingCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "border border-border bg-surface text-heading hover:bg-surface-elevated"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    active
                      ? "bg-black/15 text-primary-foreground"
                      : "bg-surface-elevated text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <a
          href="/api/dashboard/clients/export"
          download="clientflow-clients.csv"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Download className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Export CSV</span>
        </a>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search client directory"
              placeholder="Search client name, +94 mobile, email, or private notes..."
              className="min-h-[44px] w-full rounded-[10px] border border-border bg-surface pl-10 pr-3.5 py-2 text-sm text-heading placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </CardContent>
      </Card>

      {filteredClients.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title={
            clients.length === 0
              ? "No client profiles yet"
              : "No matching clients"
          }
          description={
            clients.length === 0
              ? "Clients automatically appear here after their first public or manual booking."
              : "Try clearing the search query or switching filter tabs."
          }
          action={
            clients.length === 0 ? (
              <Link
                href="/dashboard/bookings"
                className={buttonVariants({ variant: "primary" })}
              >
                Open Bookings
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredClients.map((client) => {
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
              : null;

            return (
              <Card key={client.contactKey}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-heading">
                          {client.displayName}
                        </h2>
                        {client.isReturning ? (
                          <Badge variant="teal">
                            <UserCheck
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Returning</span>
                          </Badge>
                        ) : null}
                        {!client.whatsappOptIn ? (
                          <Badge variant="outline">WhatsApp Opt-Out</Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        {formattedPhone ? (
                          <span className="inline-flex items-center gap-1 text-heading">
                            <Phone
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                            <span>{formattedPhone}</span>
                          </span>
                        ) : null}
                        {client.email ? (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{client.email}</span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-medium text-muted">
                        Recorded Spend
                      </p>
                      <p className="text-sm font-semibold text-heading tabular-nums">
                        {spendLabel}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-[10px] border border-border bg-surface-elevated/45 p-3 text-center text-xs">
                    <div>
                      <p className="text-muted">Bookings</p>
                      <p className="mt-0.5 text-sm font-semibold text-heading">
                        {client.totalBookings}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Completed</p>
                      <p className="mt-0.5 text-sm font-semibold text-success">
                        {client.completedVisits}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Last Visit</p>
                      <p className="mt-0.5 text-sm font-semibold text-heading">
                        {lastVisitLabel ?? "—"}
                      </p>
                    </div>
                  </div>

                  {client.nextBooking ? (
                    <div className="flex items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft/20 px-3 py-2 text-xs">
                      <CalendarClock
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="truncate text-heading">
                        Next: <strong>{client.nextBooking.serviceTitle}</strong>{" "}
                        on{" "}
                        {formatDateDDMMYYYY(
                          new Date(client.nextBooking.startTimeIso),
                          providerTimezone
                        )}{" "}
                        at{" "}
                        {formatUtcTimeInZone(
                          new Date(client.nextBooking.startTimeIso),
                          providerTimezone
                        )}
                      </span>
                    </div>
                  ) : null}

                  {client.privateNotes ? (
                    <div className="flex items-start gap-2 text-xs text-muted">
                      <StickyNote
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <p className="line-clamp-2 text-heading">
                        {client.privateNotes}
                      </p>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    {client.phone && client.whatsappOptIn ? (
                      <a
                        href={buildWhatsAppUrl(
                          client.phone,
                          `Hi ${client.displayName}, checking in from our booking desk.`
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
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <span className="text-xs text-muted">
                        {client.phone
                          ? "WhatsApp notifications disabled"
                          : "No WhatsApp number"}
                      </span>
                    )}

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setSelectedContactKey(client.contactKey)}
                    >
                      <span>Profile &amp; Notes</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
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
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close client profile drawer"
        onClick={onClose}
        className="fixed inset-0 bg-heading/45 backdrop-blur-xs"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Client profile for ${client.displayName}`}
        className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-border bg-surface p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Client Profile</Badge>
              {client.isReturning ? (
                <Badge variant="success">Returning Client</Badge>
              ) : null}
            </div>
            <h2 className="text-lg font-semibold text-heading">
              {client.displayName}
            </h2>
            <p className="font-mono text-xs text-muted">
              Key: {client.contactKey}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-muted hover:bg-surface-elevated hover:text-heading cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          <div className="grid grid-cols-2 gap-3 rounded-[12px] border border-border bg-surface-elevated/40 p-4 text-xs sm:grid-cols-4">
            <div>
              <p className="text-muted">Recorded Spend</p>
              <p className="mt-0.5 text-sm font-semibold text-heading">
                {spendLabel}
              </p>
            </div>
            <div>
              <p className="text-muted">Completed</p>
              <p className="mt-0.5 text-sm font-semibold text-success">
                {client.completedVisits}
              </p>
            </div>
            <div>
              <p className="text-muted">No-Shows</p>
              <p className="mt-0.5 text-sm font-semibold text-warning">
                {client.noShowCount}
              </p>
            </div>
            <div>
              <p className="text-muted">Cancelled</p>
              <p className="mt-0.5 text-sm font-semibold text-danger">
                {client.cancelledCount}
              </p>
            </div>
          </div>

          <form action={formAction} className="space-y-4" noValidate>
            <input type="hidden" name="contactKey" value={client.contactKey} />

            {state.message ? (
              <div
                role={state.success ? "status" : "alert"}
                className={`flex items-start gap-2 rounded-[10px] border px-4 py-3 text-sm font-medium ${
                  state.success
                    ? "border-success-border bg-success-soft text-success"
                    : "border-danger-border bg-danger-soft text-danger"
                }`}
              >
                {state.success ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{state.message}</span>
              </div>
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[10px] border border-border bg-surface-elevated/35 p-3">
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
                    Enable direct WhatsApp outreach buttons for this client.
                  </span>
                </span>
              </label>
            </div>

            <Textarea
              id="crm-privateNotes"
              name="privateNotes"
              label="Private Provider Notes"
              optional
              rows={4}
              maxLength={2000}
              defaultValue={client.privateNotes ?? ""}
              placeholder="Session preferences, follow-up reminders, consultation history (only visible to you)..."
            />

            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={isPending}>
                {isPending ? "Saving..." : "Save Profile & Notes"}
              </Button>
            </div>
          </form>

          <section className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-heading">
                Appointment History ({client.bookings.length})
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

            <ul className="divide-y divide-border rounded-[12px] border border-border bg-surface-elevated/30">
              {client.bookings.map((b) => {
                const start = new Date(b.startTimeIso);
                return (
                  <li
                    key={b.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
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
                      <p className="truncate text-sm font-medium text-heading">
                        {b.serviceTitle} (
                        {formatDuration(b.durationInMinutes)} &middot;{" "}
                        {formatPriceFromCents(b.priceSnapshot, b.currency)})
                      </p>
                      <p className="text-xs text-muted">
                        {formatDateDDMMYYYY(start, providerTimezone)} &middot;{" "}
                        {formatUtcTimeInZone(start, providerTimezone)}
                      </p>
                    </div>

                    <Link
                      href={`/booking/confirmation/${b.id}`}
                      className={buttonVariants({
                        variant: "ghost",
                        size: "sm",
                      })}
                    >
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Receipt</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="space-y-3 rounded-[12px] border border-danger-border/70 bg-danger-soft/30 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold text-heading">
                  PDPA Data Privacy &amp; Erasure
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  Scrubs client name, mobile phone, email, and notes across
                  bookings and CRM notes. Anonymous payment totals remain intact.
                </p>
              </div>
            </div>

            {eraseFeedback && !eraseFeedback.success ? (
              <div
                role="alert"
                className="rounded-[8px] border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
              >
                {eraseFeedback.message}
              </div>
            ) : null}

            {confirmEraseOpen ? (
              <div className="space-y-2.5 rounded-[10px] border border-danger-border bg-surface p-3">
                <p className="text-xs font-medium text-danger">
                  Permanently anonymize this client&apos;s personal details?
                  This action cannot be undone.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isLoading={isErasePending}
                    onClick={handleConfirmErase}
                    className="bg-danger text-white hover:opacity-90"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isErasePending ? "Erasing..." : "Confirm PDPA Erasure"}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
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
                variant="danger"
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
      </aside>
    </div>
  );
}
