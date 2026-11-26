import { z } from "zod";
import { normalizeClientPhone } from "@/lib/sri-lanka";

export const bookingSchema = z
  .object({
    serviceId: z.string().trim().min(1, "Please select a service."),
    startTimeIso: z.iso.datetime({
      offset: true,
      error: "Please select a valid time slot.",
    }),
    clientName: z
      .string()
      .trim()
      .min(2, "Your name must be at least 2 characters.")
      .max(80, "Your name must be at most 80 characters."),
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
  })
  .superRefine((data, ctx) => {
    if (!data.clientPhone && !data.clientEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["clientPhone"],
        message:
          "Please provide a WhatsApp mobile number or email address for your booking confirmation.",
      });
    }
  });

export type BookingInput = z.infer<typeof bookingSchema>;

export type BookingField =
  | "serviceId"
  | "startTimeIso"
  | "clientName"
  | "clientPhone"
  | "clientEmail"
  | "clientNotes";

export type BookingActionState = {
  success: boolean;
  bookingId?: string;
  message?: string;
  fieldErrors?: Partial<Record<BookingField, string>>;
};
