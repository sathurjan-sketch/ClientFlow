import { z } from "zod";
import { SERVICE_LOCATION_TYPES, SUPPORTED_CURRENCIES } from "@/lib/sri-lanka";

function rejectBlankNumber(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return NaN;
  }
  return value;
}

export const serviceSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Service title must be at least 2 characters.")
      .max(100, "Service title must be at most 100 characters."),
    description: z
      .string()
      .trim()
      .max(500, "Description must be at most 500 characters.")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    durationInMinutes: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Duration must be a valid number." })
        .int("Duration must be a whole number of minutes.")
        .min(5, "Duration must be at least 5 minutes.")
        .max(480, "Duration must be at most 480 minutes.")
    ),
    currency: z.enum(SUPPORTED_CURRENCIES).default("LKR"),
    priceInDollars: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Price must be a valid number." })
        .finite("Price must be a valid number.")
        .min(0, "Price cannot be negative.")
        .max(1_000_000, "Price must be at most 1,000,000.")
        .refine(
          (val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
          "Price can have at most 2 decimal places."
        )
    ),
    locationType: z.enum(SERVICE_LOCATION_TYPES).default("IN_PERSON"),
    locationDetails: z
      .string()
      .trim()
      .max(240, "Location details must be at most 240 characters.")
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    bufferBeforeMinutes: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Buffer before must be a valid number." })
        .int("Buffer before must be a whole number of minutes.")
        .min(0, "Buffer before cannot be negative.")
        .max(180, "Buffer before must be at most 180 minutes.")
    ),
    bufferAfterMinutes: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Buffer after must be a valid number." })
        .int("Buffer after must be a whole number of minutes.")
        .min(0, "Buffer after cannot be negative.")
        .max(180, "Buffer after must be at most 180 minutes.")
    ),
    minNoticeMinutes: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Minimum notice must be a valid number." })
        .int("Minimum notice must be a whole number of minutes.")
        .min(0, "Minimum notice cannot be negative.")
        .max(10_080, "Minimum notice must be at most 10,080 minutes (7 days).")
    ),
    maxHorizonDays: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Booking horizon must be a valid number." })
        .int("Booking horizon must be a whole number of days.")
        .min(1, "Booking horizon must be at least 1 day.")
        .max(365, "Booking horizon must be at most 365 days.")
    ),
    isActive: z.boolean().default(true),
  })
  .transform(({ priceInDollars, ...rest }) => ({
    ...rest,
    priceInCents: Math.round(priceInDollars * 100),
  }));

export type ServiceInput = z.infer<typeof serviceSchema>;

export type ServiceField =
  | "title"
  | "description"
  | "durationInMinutes"
  | "currency"
  | "priceInDollars"
  | "locationType"
  | "locationDetails"
  | "bufferBeforeMinutes"
  | "bufferAfterMinutes"
  | "minNoticeMinutes"
  | "maxHorizonDays"
  | "isActive";

export type ServiceActionState = {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<Record<ServiceField, string>>;
};
