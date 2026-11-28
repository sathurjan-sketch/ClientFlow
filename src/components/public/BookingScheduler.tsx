"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { createBookingAction } from "@/actions/booking";
import {
  formatYYYYMMDDToDDMMYYYY,
  invalidateSlotCache,
  SlotPicker,
} from "@/components/booking/SlotPicker";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { getServicePaymentPolicyShortLabel } from "@/lib/sri-lanka";
import type { TimeSlot } from "@/lib/slots";
import type { BookingActionState } from "@/lib/validations/booking";

type BookingSchedulerProps = {
  providerId: string;
  providerName: string;
  providerTimezone: string;
  service: {
    id: string;
    title: string;
    durationInMinutes: number;
    price: number;
    currency: string;
    paymentPolicy?: string;
    depositAmount?: number;
    maxHorizonDays: number;
  };
  enabledDaysOfWeek: number[];
};

const INITIAL_STATE: BookingActionState = {
  success: false,
};

function getInitialDateStringInZone(
  timeZone: string,
  enabledDaysOfWeek: number[]
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  let todayStr: string;
  try {
    todayStr = formatter.format(new Date());
  } catch {
    todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  const [y, m, d] = todayStr.split("-").map(Number);
  const enabledSet = new Set(enabledDaysOfWeek);
  for (let offset = 0; offset < 30; offset += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    if (enabledSet.has(dt.getUTCDay())) {
      const yy = dt.getUTCFullYear();
      const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(dt.getUTCDate()).padStart(2, "0");
      return `${yy}-${mm}-${dd}`;
    }
  }
  return todayStr;
}

export function BookingScheduler({
  providerId,
  providerName,
  providerTimezone,
  service,
  enabledDaysOfWeek,
}: BookingSchedulerProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createBookingAction,
    INITIAL_STATE
  );

  // Active flow step: 2 (Date & Time), 3 (Your Details), 4 (Confirm)
  const [step, setStep] = useState<2 | 3 | 4>(2);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getInitialDateStringInZone(providerTimezone, enabledDaysOfWeek)
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Preserved form inputs across step navigation
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientNotes, setClientNotes] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);

  useEffect(() => {
    if (state.success && state.bookingId) {
      invalidateSlotCache(service.id);
      router.push(`/booking/confirmation/${state.bookingId}`);
    }
  }, [state.success, state.bookingId, service.id, router]);

  if (enabledDaysOfWeek.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
        title="No availability configured"
        description={`${providerName} hasn't set weekly booking hours yet. Please check back later.`}
      />
    );
  }

  const bookingSteps = [
    { id: 1, label: "Service" },
    { id: 2, label: "Date & Time" },
    { id: 3, label: "Your Details" },
    { id: 4, label: "Confirm" },
  ] as const;

  const formattedDate = formatYYYYMMDDToDDMMYYYY(selectedDate);
  const formattedPrice = formatPriceFromCents(service.price, service.currency);

  const isSlotConflictError = Boolean(
    state.message &&
      !state.success &&
      (state.fieldErrors?.startTimeIso ||
        state.message.toLowerCase().includes("no longer available") ||
        state.message.toLowerCase().includes("just booked"))
  );

  function handleContinueFromDetails() {
    if (clientName.trim().length < 2) {
      setStepError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!clientPhone.trim() && !clientEmail.trim()) {
      setStepError(
        "Please provide a WhatsApp mobile number or email address for your confirmation."
      );
      return;
    }
    setStepError(null);
    setStep(4);
  }

  function handleRefreshStaleSlots() {
    invalidateSlotCache(service.id);
    setSelectedSlot(null);
    setRefreshKey((prev) => prev + 1);
    setStepError(null);
    setStep(2);
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Booking progress">
        <Card>
          <CardContent className="p-3 sm:p-4">
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {bookingSteps.map(({ id, label }) => {
                const status =
                  id < step ? "done" : id === step ? "active" : "upcoming";
                const canJumpBack = id === 2 || (id === 3 && Boolean(selectedSlot));

                return (
                  <li key={id}>
                    <button
                      type="button"
                      disabled={id === 1 || !canJumpBack}
                      onClick={() => {
                        if (id === 2 || id === 3) {
                          setStepError(null);
                          setStep(id);
                        }
                      }}
                      className={`flex w-full items-center gap-2 text-left ${
                        canJumpBack && id !== step
                          ? "cursor-pointer hover:opacity-80"
                          : "cursor-default"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                          status === "done"
                            ? "bg-primary text-primary-foreground"
                            : status === "active"
                              ? "border-2 border-primary bg-primary-soft text-primary"
                              : "border border-border bg-surface-elevated text-muted"
                        }`}
                      >
                        {status === "done" ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          id
                        )}
                      </span>
                      <span
                        className={`truncate text-xs font-semibold sm:text-sm ${
                          status === "upcoming" ? "text-muted" : "text-heading"
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </nav>

      {step === 2 ? (
        <Card>
          <CardHeader>
            <CardTitle>2. Select Date &amp; Time</CardTitle>
            <CardDescription>
              Pick an available date and start time in {providerTimezone}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SlotPicker
              providerId={providerId}
              serviceId={service.id}
              providerTimezone={providerTimezone}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              selectedSlotIso={selectedSlot?.startTimeIso ?? ""}
              onSelectSlot={setSelectedSlot}
              enabledDaysOfWeek={enabledDaysOfWeek}
              maxDays={Math.min(service.maxHorizonDays, 30)}
              refreshKey={refreshKey}
            />

            <div className="flex items-center justify-end border-t border-border pt-4">
              <Button
                variant="primary"
                size="lg"
                disabled={!selectedSlot}
                onClick={() => {
                  setStepError(null);
                  setStep(3);
                }}
              >
                <span>Continue to Your Details</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 3 && selectedSlot ? (
        <Card>
          <CardHeader>
            <CardTitle>3. Enter Your Details</CardTitle>
            <CardDescription>
              Selected:{" "}
              <span className="font-semibold text-heading">
                {formattedDate} at {selectedSlot.providerTimeLabel}
              </span>{" "}
              ({providerTimezone})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {stepError ? (
              <div
                role="alert"
                className="rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
              >
                {stepError}
              </div>
            ) : null}

            <Input
              id="clientName"
              type="text"
              label="Full Name"
              required
              minLength={2}
              maxLength={80}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Kavindu Perera"
              error={state.fieldErrors?.clientName}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Input
                id="clientPhone"
                type="tel"
                label="WhatsApp / Mobile Number"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="077 123 4567"
                hint="Sri Lankan 07X XXX XXXX, +94 7X XXX XXXX, or international number."
                error={state.fieldErrors?.clientPhone}
              />

              <Input
                id="clientEmail"
                type="email"
                label="Email Address"
                optional
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="kavindu@example.com"
                hint="Provide a mobile number, email address, or both."
                error={state.fieldErrors?.clientEmail}
              />
            </div>

            <Textarea
              id="clientNotes"
              label="Notes"
              optional
              rows={3}
              maxLength={500}
              value={clientNotes}
              onChange={(e) => setClientNotes(e.target.value)}
              placeholder="Share any context or questions ahead of our session."
              error={state.fieldErrors?.clientNotes}
            />

            <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Change Date &amp; Time</span>
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={handleContinueFromDetails}
              >
                <span>Review &amp; Confirm</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === 4 && selectedSlot ? (
        <Card>
          <CardHeader>
            <CardTitle>4. Confirm Your Booking</CardTitle>
            <CardDescription>
              Review your appointment summary below before confirming.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {state.message && !state.success ? (
              <div
                role="alert"
                className="space-y-3 rounded-[12px] border border-danger-border bg-danger-soft p-4 text-sm text-danger"
              >
                <div className="flex items-start gap-2.5 font-medium">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{state.message}</span>
                </div>
                {isSlotConflictError ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRefreshStaleSlots}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Refresh Available Slots &amp; Pick Another Time</span>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStep(3)}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Your Details</span>
                  </Button>
                )}
              </div>
            ) : null}

            <dl className="grid grid-cols-1 gap-4 rounded-[12px] border border-border bg-surface-elevated/50 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Service
                </dt>
                <dd className="mt-1 text-sm font-semibold text-heading">
                  {service.title}
                </dd>
                <dd className="text-xs text-muted">
                  {formatDuration(service.durationInMinutes)} &middot;{" "}
                  {formattedPrice}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Date &amp; Time
                </dt>
                <dd className="mt-1 text-sm font-semibold text-heading">
                  {formattedDate} at {selectedSlot.providerTimeLabel}
                </dd>
                <dd className="text-xs text-muted">({providerTimezone})</dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Client
                </dt>
                <dd className="mt-1 text-sm font-medium text-heading">
                  {clientName}
                </dd>
                <dd className="text-xs text-muted">
                  {[clientPhone.trim(), clientEmail.trim()]
                    .filter(Boolean)
                    .join(" · ")}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Payment Terms
                </dt>
                <dd className="mt-1 text-xs font-medium text-heading">
                  {service.paymentPolicy === "DEPOSIT_REQUIRED" &&
                  (service.depositAmount ?? 0) > 0
                    ? `Deposit required: ${formatPriceFromCents(
                        service.depositAmount ?? 0,
                        service.currency
                      )}`
                    : getServicePaymentPolicyShortLabel(service.paymentPolicy)}
                </dd>
              </div>

              {clientNotes.trim() ? (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Notes
                  </dt>
                  <dd className="mt-1 text-xs text-heading">
                    {clientNotes.trim()}
                  </dd>
                </div>
              ) : null}
            </dl>

            <form action={formAction} className="relative" noValidate>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
              >
                <label htmlFor="booking-website-field">Website</label>
                <input
                  id="booking-website-field"
                  type="text"
                  name="website"
                  defaultValue=""
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>
              <input type="hidden" name="serviceId" value={service.id} />
              <input
                type="hidden"
                name="startTimeIso"
                value={selectedSlot.startTimeIso}
              />
              <input type="hidden" name="clientName" value={clientName} />
              <input type="hidden" name="clientPhone" value={clientPhone} />
              <input type="hidden" name="clientEmail" value={clientEmail} />
              <input type="hidden" name="clientNotes" value={clientNotes} />

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setStep(3)}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Details</span>
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={isPending}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{isPending ? "Confirming..." : "Confirm Booking"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
