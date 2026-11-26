import { z } from "zod";
import type { PaymentEntryType, PaymentStatus } from "@/generated/prisma/client";
import { SUPPORTED_CURRENCIES } from "@/lib/sri-lanka";

function rejectBlankNumber(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return NaN;
  }
  return value;
}

export const PAYMENT_ENTRY_TYPES = ["PAYMENT", "DEPOSIT", "REFUND"] as const;
export const PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "ONLINE_DEPOSIT",
  "OTHER",
] as const;
export const PAYMENT_STATUSES = [
  "UNPAID",
  "DEPOSIT_PAID",
  "PAID",
  "REFUND_PENDING",
  "REFUNDED",
] as const;

export const paymentSchema = z
  .object({
    bookingId: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    type: z.enum(PAYMENT_ENTRY_TYPES).default("PAYMENT"),
    method: z.enum(PAYMENT_METHODS).default("CASH"),
    currency: z.enum(SUPPORTED_CURRENCIES).default("LKR"),
    amount: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Amount must be a valid number." })
        .finite("Amount must be a valid number.")
        .gt(0, "Amount must be greater than 0.")
        .max(1_000_000, "Amount must be at most 1,000,000.")
        .refine(
          (val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
          "Amount can have at most 2 decimal places."
        )
    ),
    reference: z
      .string()
      .trim()
      .max(120, "Reference must be at most 120 characters.")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    notes: z
      .string()
      .trim()
      .max(300, "Notes must be at most 300 characters.")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .transform(({ amount, ...rest }) => ({
    ...rest,
    amountInCents: Math.round(amount * 100),
  }));

export type PaymentField =
  | "bookingId"
  | "type"
  | "method"
  | "currency"
  | "amount"
  | "reference"
  | "notes";

export type PaymentActionState = {
  success: boolean;
  paymentId?: string;
  message?: string;
  fieldErrors?: Partial<Record<PaymentField, string>>;
};

/**
 * Computes resulting Booking.paymentStatus from all recorded payment entries on that booking.
 */
export function computeBookingPaymentStatus(params: {
  entries: Array<{ type: PaymentEntryType; amount: number }>;
  priceSnapshot: number;
}): PaymentStatus {
  let collected = 0;
  let refunded = 0;

  for (const entry of params.entries) {
    if (entry.type === "REFUND") {
      refunded += entry.amount;
    } else {
      collected += entry.amount;
    }
  }

  const netCollected = collected - refunded;

  if (refunded > 0 && netCollected <= 0) {
    return "REFUNDED";
  }

  if (params.priceSnapshot > 0 && netCollected >= params.priceSnapshot) {
    return "PAID";
  }

  if (netCollected > 0) {
    return params.priceSnapshot === 0 ? "PAID" : "DEPOSIT_PAID";
  }

  return "UNPAID";
}
