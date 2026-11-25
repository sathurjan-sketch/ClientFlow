import { z } from "zod";

export const bookingSchema = z.object({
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
  clientEmail: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address.")),
  clientNotes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type BookingInput = z.infer<typeof bookingSchema>;

export type BookingField =
  | "serviceId"
  | "startTimeIso"
  | "clientName"
  | "clientEmail"
  | "clientNotes";

export type BookingActionState = {
  success: boolean;
  bookingId?: string;
  message?: string;
  fieldErrors?: Partial<Record<BookingField, string>>;
};
