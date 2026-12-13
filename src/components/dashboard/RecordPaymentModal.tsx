"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, X } from "lucide-react";
import { recordPaymentAction } from "@/actions/payment";
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { formatPriceFromCents } from "@/lib/format";
import {
  getPaymentEntryTypeLabel,
  getPaymentMethodLabel,
  normalizeCurrency,
  SUPPORTED_CURRENCIES,
} from "@/lib/sri-lanka";
import {
  PAYMENT_ENTRY_TYPES,
  PAYMENT_METHODS,
  type PaymentActionState,
} from "@/lib/validations/payment";

export type PaymentBookingOption = {
  id: string;
  clientName: string;
  serviceTitle: string;
  currency: string;
  priceSnapshot: number;
  paidNetCents: number;
  startLabel: string;
  paymentStatus: string;
};

type RecordPaymentModalProps = {
  defaultCurrency: string;
  bookingOptions: PaymentBookingOption[];
  buttonLabel?: string;
  buttonVariant?: ButtonVariant;
  buttonSize?: ButtonSize;
};

const INITIAL_STATE: PaymentActionState = {
  success: false,
};

function formatCentsForInput(cents: number, currency: string): string {
  if (cents <= 0) return "";
  if (currency === "LKR" && cents % 100 === 0) {
    return String(cents / 100);
  }
  return (cents / 100).toFixed(2);
}

export function RecordPaymentModal({
  defaultCurrency,
  bookingOptions,
  buttonLabel = "Record Payment",
  buttonVariant = "primary",
  buttonSize = "sm",
}: RecordPaymentModalProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <Button
        variant={buttonVariant}
        size={buttonSize}
        onClick={() => {
          setFormKey((prev) => prev + 1);
          setIsOpen(true);
        }}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </Button>

      {isOpen ? (
        <RecordPaymentModalInner
          key={formKey}
          defaultCurrency={defaultCurrency}
          bookingOptions={bookingOptions}
          onResetForm={() => setFormKey((prev) => prev + 1)}
          onClose={() => {
            setIsOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function RecordPaymentModalInner({
  defaultCurrency,
  bookingOptions,
  onResetForm,
  onClose,
}: {
  defaultCurrency: string;
  bookingOptions: PaymentBookingOption[];
  onResetForm: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    recordPaymentAction,
    INITIAL_STATE
  );

  const [bookingId, setBookingId] = useState<string>("");
  const [entryType, setEntryType] = useState<string>("PAYMENT");
  const [method, setMethod] = useState<string>("CASH");
  const [standaloneCurrency, setStandaloneCurrency] = useState<string>(
    normalizeCurrency(defaultCurrency)
  );
  const [amountInput, setAmountInput] = useState<string>("");

  const selectedBooking =
    bookingOptions.find((option) => option.id === bookingId) ?? null;
  const effectiveCurrency = selectedBooking
    ? normalizeCurrency(selectedBooking.currency)
    : standaloneCurrency;
  const currencyPrefix = effectiveCurrency === "USD" ? "$" : "Rs.";

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  function handleBookingChange(nextId: string) {
    setBookingId(nextId);
    const match = bookingOptions.find((option) => option.id === nextId);
    if (!match) {
      return;
    }
    const remaining = Math.max(0, match.priceSnapshot - match.paidNetCents);
    const suggested = remaining > 0 ? remaining : match.priceSnapshot;
    if (suggested > 0) {
      setAmountInput(formatCentsForInput(suggested, match.currency));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close payment modal"
        onClick={onClose}
        className="fixed inset-0 bg-[#172554]/40 backdrop-blur-[2px] dark:bg-black/65"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Record cash or bank transfer payment"
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[12px] border border-border bg-surface p-6 shadow-[var(--shadow-popover)] dark:border-white/15"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Payment Ledger
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-heading">
              Record Payment Entry
            </h2>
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

        <form action={formAction} className="mt-5 space-y-4" noValidate>
          {state.message ? (
            <div
              role={state.success ? "status" : "alert"}
              className={`flex items-start gap-2.5 rounded-[10px] border px-4 py-3 text-sm font-medium ${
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

          <Select
            id="pay-bookingId"
            name="bookingId"
            label="Link to Booking (Optional)"
            value={bookingId}
            onChange={(e) => handleBookingChange(e.target.value)}
            error={state.fieldErrors?.bookingId}
          >
            <option value="">Standalone / Unlinked Entry</option>
            {bookingOptions.map((option) => {
              const remaining = Math.max(
                0,
                option.priceSnapshot - option.paidNetCents
              );
              return (
                <option key={option.id} value={option.id}>
                  {option.clientName} — {option.serviceTitle} ({option.startLabel}
                  )
                  {remaining > 0
                    ? ` · Bal: ${formatPriceFromCents(remaining, option.currency)}`
                    : ""}
                </option>
              );
            })}
          </Select>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              id="pay-type"
              name="type"
              label="Entry Type"
              value={entryType}
              onChange={(e) => setEntryType(e.target.value)}
              error={state.fieldErrors?.type}
            >
              {PAYMENT_ENTRY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {getPaymentEntryTypeLabel(t)}
                </option>
              ))}
            </Select>

            <Select
              id="pay-method"
              name="method"
              label="Payment Method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              error={state.fieldErrors?.method}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {getPaymentMethodLabel(m)}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {selectedBooking ? (
              <div>
                <input
                  type="hidden"
                  name="currency"
                  value={effectiveCurrency}
                />
                <span className="mb-1.5 block text-sm font-medium text-heading">
                  Currency
                </span>
                <div className="flex min-h-[44px] items-center rounded-[10px] border border-border bg-surface-elevated/60 px-3.5 text-sm font-medium text-heading">
                  {effectiveCurrency} (matched to booking)
                </div>
              </div>
            ) : (
              <Select
                id="pay-currency"
                name="currency"
                label="Currency"
                value={standaloneCurrency}
                onChange={(e) => setStandaloneCurrency(e.target.value)}
                error={state.fieldErrors?.currency}
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code === "LKR" ? "LKR (Rs.)" : "USD ($)"}
                  </option>
                ))}
              </Select>
            )}

            <Input
              id="pay-amount"
              name="amount"
              type="number"
              label={`Amount (${effectiveCurrency})`}
              leadingAddon={currencyPrefix}
              step={effectiveCurrency === "LKR" ? "1" : "0.01"}
              min="0.01"
              max="1000000"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={effectiveCurrency === "LKR" ? "3500" : "25.00"}
              error={state.fieldErrors?.amount}
            />
          </div>

          <Input
            id="pay-reference"
            name="reference"
            type="text"
            label="Bank Slip / Receipt Reference"
            optional
            maxLength={120}
            placeholder="e.g., BOC-842910 or Cash Receipt #14"
            error={state.fieldErrors?.reference}
          />

          <Textarea
            id="pay-notes"
            name="notes"
            label="Notes"
            optional
            rows={2}
            maxLength={300}
            placeholder="Optional note about partial deposit, bank transfer, or refund..."
            error={state.fieldErrors?.notes}
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
            {state.success ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetForm}
                >
                  Record Another
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={onClose}
                >
                  Done
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                >
                  {isPending ? "Saving..." : "Save Payment"}
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
