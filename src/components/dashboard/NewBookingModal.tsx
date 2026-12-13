"use client";

import { useActionState, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, X } from "lucide-react";
import { createManualBookingAction } from "@/actions/booking";
import { invalidateSlotCache } from "@/components/booking/SlotPicker";
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
  buttonVariants,
} from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";

const SlotPicker = dynamic(
  () => import("@/components/booking/SlotPicker").then((m) => m.SlotPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-56" />,
  }
);
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import type { TimeSlot } from "@/lib/slots";
import type { BookingActionState } from "@/lib/validations/booking";

export type ManualBookingServiceOption = {
  id: string;
  title: string;
  durationInMinutes: number;
  price: number;
  currency: string;
  maxHorizonDays: number;
};

type NewBookingModalProps = {
  providerId: string;
  providerTimezone: string;
  services: ManualBookingServiceOption[];
  enabledDaysOfWeek?: number[];
  defaultDate?: string;
  buttonVariant?: ButtonVariant;
  buttonSize?: ButtonSize;
  buttonLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

const INITIAL_STATE: BookingActionState = {
  success: false,
};

function getTodayInZone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
}

export function NewBookingModal({
  providerId,
  providerTimezone,
  services,
  enabledDaysOfWeek,
  defaultDate,
  buttonVariant = "primary",
  buttonSize = "sm",
  buttonLabel = "New Booking",
  open,
  onOpenChange,
  hideTrigger = false,
}: NewBookingModalProps) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [computedTodayStr, setComputedTodayStr] = useState(defaultDate ?? "");

  const isControlled = typeof open === "boolean";
  const isOpen = isControlled ? open : uncontrolledOpen;
  const resolvedTodayStr = computedTodayStr || defaultDate || "";

  function setOpenState(nextOpen: boolean) {
    if (!isControlled) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  }

  if (services.length === 0) {
    if (hideTrigger) {
      return null;
    }
    return (
      <Link
        href="/dashboard/services/new"
        className={buttonVariants({
          variant: buttonVariant,
          size: buttonSize,
        })}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add Service to Book</span>
      </Link>
    );
  }

  return (
    <>
      {!hideTrigger ? (
        <Button
          variant={buttonVariant}
          size={buttonSize}
          onClick={() => {
            setComputedTodayStr(getTodayInZone(providerTimezone));
            setFormKey((prev) => prev + 1);
            setOpenState(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </Button>
      ) : null}

      {isOpen ? (
        <NewBookingModalInner
          key={formKey}
          providerId={providerId}
          providerTimezone={providerTimezone}
          services={services}
          enabledDaysOfWeek={enabledDaysOfWeek}
          defaultDate={defaultDate || resolvedTodayStr}
          todayDateStr={resolvedTodayStr}
          onClose={() => {
            setOpenState(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function NewBookingModalInner({
  providerId,
  providerTimezone,
  services,
  enabledDaysOfWeek,
  defaultDate,
  todayDateStr,
  onClose,
}: {
  providerId: string;
  providerTimezone: string;
  services: ManualBookingServiceOption[];
  enabledDaysOfWeek?: number[];
  defaultDate: string;
  todayDateStr: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createManualBookingAction,
    INITIAL_STATE
  );

  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [source, setSource] = useState<
    "MANUAL_PHONE" | "WHATSAPP" | "WALK_IN"
  >("WHATSAPP");

  useEffect(() => {
    if (state.success) {
      invalidateSlotCache(serviceId);
      router.refresh();
    }
  }, [state.success, serviceId, router]);

  const activeService =
    services.find((item) => item.id === serviceId) ?? services[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-[#172554]/40 backdrop-blur-[2px] dark:bg-black/65"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create manual booking"
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[12px] border border-border bg-surface p-6 shadow-[var(--shadow-popover)] dark:border-white/15"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold text-heading">
              New Manual / Walk-In Booking
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Uses live availability rules and prevents double-bookings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-muted hover:bg-surface-elevated hover:text-heading cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {state.success && state.bookingId ? (
          <div className="mt-6 space-y-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-heading">
                Booking Recorded &amp; Confirmed
              </h3>
              <p className="mt-1 text-sm text-muted">
                The appointment has been added to your schedule and the slot is
                now reserved.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/booking/confirmation/${state.bookingId}`}
                className={buttonVariants({ variant: "outline" })}
              >
                View Receipt
              </Link>
              <Button variant="primary" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form action={formAction} className="mt-5 space-y-5" noValidate>
            <input
              type="hidden"
              name="startTimeIso"
              value={selectedSlot?.startTimeIso ?? ""}
            />

            {state.message && !state.success ? (
              <div
                role="alert"
                className="rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
              >
                {state.message}
              </div>
            ) : null}

            {state.fieldErrors?.startTimeIso ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {state.fieldErrors.startTimeIso}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                id="manual-serviceId"
                name="serviceId"
                label="Service"
                value={serviceId}
                onChange={(e) => {
                  setServiceId(e.target.value);
                  setSelectedSlot(null);
                }}
                error={state.fieldErrors?.serviceId}
              >
                {services.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.title} ({formatDuration(svc.durationInMinutes)} &middot;{" "}
                    {formatPriceFromCents(svc.price, svc.currency)})
                  </option>
                ))}
              </Select>

              <Select
                id="manual-source"
                name="source"
                label="Booking Source"
                value={source}
                onChange={(e) =>
                  setSource(
                    e.target.value as "MANUAL_PHONE" | "WHATSAPP" | "WALK_IN"
                  )
                }
                error={state.fieldErrors?.source}
              >
                <option value="WHATSAPP">WhatsApp Message</option>
                <option value="MANUAL_PHONE">Phone Call</option>
                <option value="WALK_IN">Walk-In Client</option>
              </Select>
            </div>

            {activeService ? (
              <div className="rounded-[12px] border border-border bg-surface-elevated/30 p-4">
                <SlotPicker
                  key={activeService.id}
                  providerId={providerId}
                  serviceId={activeService.id}
                  providerTimezone={providerTimezone}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  selectedSlotIso={selectedSlot?.startTimeIso ?? ""}
                  onSelectSlot={setSelectedSlot}
                  enabledDaysOfWeek={enabledDaysOfWeek}
                  maxDays={activeService.maxHorizonDays}
                  todayDateStr={todayDateStr}
                />
              </div>
            ) : null}

            <Input
              id="manual-clientName"
              name="clientName"
              type="text"
              label="Client Name"
              required
              minLength={2}
              maxLength={80}
              placeholder="Kavindu Perera"
              error={state.fieldErrors?.clientName}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="manual-clientPhone"
                name="clientPhone"
                type="tel"
                label="WhatsApp / Mobile Number"
                placeholder="077 123 4567"
                error={state.fieldErrors?.clientPhone}
              />

              <Input
                id="manual-clientEmail"
                name="clientEmail"
                type="email"
                label="Email Address"
                optional
                placeholder="kavindu@example.com"
                error={state.fieldErrors?.clientEmail}
              />
            </div>

            <Textarea
              id="manual-clientNotes"
              name="clientNotes"
              label="Notes"
              optional
              rows={2}
              maxLength={500}
              placeholder="Optional internal or client context."
              error={state.fieldErrors?.clientNotes}
            />

            <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isPending}
                disabled={!selectedSlot}
              >
                {isPending ? "Booking..." : "Confirm Booking"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
