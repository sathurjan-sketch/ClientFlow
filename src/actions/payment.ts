"use server";

import { revalidatePath } from "next/cache";
import type { PaymentStatus } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  computeBookingPaymentStatus,
  PAYMENT_STATUSES,
  type PaymentActionState,
  type PaymentField,
  paymentSchema,
} from "@/lib/validations/payment";

const PAYMENT_FIELDS = new Set<PaymentField>([
  "bookingId",
  "type",
  "method",
  "currency",
  "amount",
  "reference",
  "notes",
]);

const PAYMENT_STATUS_SET = new Set<string>(PAYMENT_STATUSES);

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidatePaymentPaths(params: {
  slug?: string | null;
  bookingId?: string | null;
  manageToken?: string | null;
}) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/calendar");
  if (params.bookingId) {
    revalidatePath(`/booking/confirmation/${params.bookingId}`);
  }
  if (params.manageToken) {
    revalidatePath(`/booking/manage/${params.manageToken}`);
  }
  if (params.slug) {
    revalidatePath(`/${params.slug}`);
  }
}

export async function recordPaymentAction(
  _prevState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  const user = await requireCurrentUser();

  const parsed = paymentSchema.safeParse({
    bookingId: getStringField(formData, "bookingId"),
    type: getStringField(formData, "type") || "PAYMENT",
    method: getStringField(formData, "method") || "CASH",
    currency: getStringField(formData, "currency") || user.currency || "LKR",
    amount: getStringField(formData, "amount"),
    reference: getStringField(formData, "reference"),
    notes: getStringField(formData, "notes"),
  });

  if (!parsed.success) {
    const fieldErrors: PaymentActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        typeof field === "string" &&
        PAYMENT_FIELDS.has(field as PaymentField) &&
        !fieldErrors[field as PaymentField]
      ) {
        fieldErrors[field as PaymentField] = issue.message;
      }
    }

    return {
      success: false,
      message: "Please review the highlighted fields.",
      fieldErrors,
    };
  }

  const { bookingId, type, method, currency, amountInCents, reference, notes } =
    parsed.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      let manageToken: string | null = null;

      if (bookingId) {
        const booking = await tx.booking.findFirst({
          where: {
            id: bookingId,
            userId: user.id,
          },
          select: {
            id: true,
            currency: true,
            priceSnapshot: true,
            manageToken: true,
          },
        });

        if (!booking) {
          return { error: "Selected booking was not found." } as const;
        }

        if (booking.currency !== currency) {
          return {
            error: `Payment currency must match this booking's currency (${booking.currency}).`,
          } as const;
        }

        manageToken = booking.manageToken;

        const record = await tx.paymentRecord.create({
          data: {
            userId: user.id,
            bookingId: booking.id,
            type,
            method,
            amount: amountInCents,
            currency,
            reference,
            notes,
          },
          select: { id: true },
        });

        const allEntries = await tx.paymentRecord.findMany({
          where: {
            bookingId: booking.id,
            userId: user.id,
          },
          select: {
            type: true,
            amount: true,
          },
        });

        const nextStatus = computeBookingPaymentStatus({
          entries: allEntries,
          priceSnapshot: booking.priceSnapshot,
        });

        await tx.booking.update({
          where: { id: booking.id },
          data: { paymentStatus: nextStatus },
        });

        return { paymentId: record.id, manageToken } as const;
      }

      const record = await tx.paymentRecord.create({
        data: {
          userId: user.id,
          bookingId: null,
          type,
          method,
          amount: amountInCents,
          currency,
          reference,
          notes,
        },
        select: { id: true },
      });

      return { paymentId: record.id, manageToken: null } as const;
    });

    if ("error" in outcome && outcome.error) {
      return {
        success: false,
        message: outcome.error,
      };
    }

    revalidatePaymentPaths({
      slug: user.slug,
      bookingId,
      manageToken: outcome.manageToken,
    });

    return {
      success: true,
      paymentId: outcome.paymentId,
      message: "Payment entry recorded.",
    };
  } catch {
    return {
      success: false,
      message: "Unable to record payment entry right now.",
    };
  }
}

export async function updateBookingPaymentStatusAction(
  bookingId: string,
  paymentStatus: PaymentStatus
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();
  const trimmedId = bookingId.trim();

  if (!trimmedId || !PAYMENT_STATUS_SET.has(paymentStatus)) {
    return {
      success: false,
      message: "Invalid payment status request.",
    };
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: trimmedId,
      userId: user.id,
    },
    select: {
      id: true,
      manageToken: true,
    },
  });

  if (!booking) {
    return {
      success: false,
      message: "Booking not found.",
    };
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: { paymentStatus },
  });

  revalidatePaymentPaths({
    slug: user.slug,
    bookingId: booking.id,
    manageToken: booking.manageToken,
  });

  return {
    success: true,
    message: "Payment status updated.",
  };
}
