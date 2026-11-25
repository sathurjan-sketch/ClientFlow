import { z } from "zod";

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
    priceInDollars: z.preprocess(
      rejectBlankNumber,
      z.coerce
        .number({ error: "Price must be a valid number." })
        .finite("Price must be a valid number.")
        .min(0, "Price cannot be negative.")
        .max(100000, "Price must be at most $100,000.")
        .refine(
          (val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
          "Price can have at most 2 decimal places."
        )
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
  | "priceInDollars"
  | "isActive";

export type ServiceActionState = {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<Record<ServiceField, string>>;
};
