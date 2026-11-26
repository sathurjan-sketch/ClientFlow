import { z } from "zod";
import { normalizeClientPhone } from "@/lib/sri-lanka";

export const MANUAL_BOOKING_SOURCES = [
  "MANUAL_PHONE",
  "WHATSAPP",
  "WALK_IN",
] as const;

export const ALLOWED_PROVIDER_BOOKING_STATUSES = [
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

const baseBookingFields = {
  serviceId: z.string().trim().min(1, "Please select a service."),
  startTimeIso: z.iso.datetime({
    offset: true,
    error: "Please select a valid time slot.",
  }),
  clientName: z
    .string()
    .trim()
    .min(2, "Client name must be at least 2 characters.")
    .max(80, "Client name must be at most 80 characters."),
  clientPhone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val, ctx) => {
      if (!val || val.length === 0) {
        return null;
      }
      const normalized = normalizeClientPhone(val);
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          message:
            "Enter a valid mobile number (e.g., 077 123 4567 or +94 77 123 4567).",
        });
        return z.NEVER;
      }
      return normalized;
    }),
  clientEmail: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .nullable()
    .transform((val, ctx) => {
      if (!val || val.length === 0) {
        return null;
      }
      const emailCheck = z.email().safeParse(val);
      if (!emailCheck.success) {
        ctx.addIssue({
          code: "custom",
          message: "Please enter a valid email address.",
        });
        return z.NEVER;
      }
      return emailCheck.data;
    }),
  clientNotes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
};

export const bookingSchema = z
  .object(baseBookingFields)
  .superRefine((data, ctx) => {
    if (!data.clientPhone && !data.clientEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["clientPhone"],
        message:
          "Please provide a WhatsApp mobile number or email address for the booking confirmation.",
      });
    }
  });

export const manualBookingSchema = z
  .object({
    ...baseBookingFields,
    source: z.enum(MANUAL_BOOKING_SOURCES).default("MANUAL_PHONE"),
  })
  .superRefine((data, ctx) => {
    if (!data.clientPhone && !data.clientEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["clientPhone"],
        message:
          "Please provide a mobile number or email address for the client.",
      });
    }
  });

export const rescheduleSlotSchema = z.object({
  newStartTimeIso: z.iso.datetime({
    offset: true,
    error: "Please select a valid new time slot.",
  }),
});

export type BookingInput = z.infer<typeof bookingSchema>;
export type ManualBookingInput = z.infer<typeof manualBookingSchema>;

export type BookingField =
  | "serviceId"
  | "startTimeIso"
  | "clientName"
  | "clientPhone"
  | "clientEmail"
  | "clientNotes"
  | "source";

export type BookingActionState = {
  success: boolean;
  bookingId?: string;
  manageToken?: string;
  message?: string;
  fieldErrors?: Partial<Record<BookingField, string>>;
};
