import { z } from "zod";
import { normalizeSriLankanPhone, SUPPORTED_CURRENCIES } from "@/lib/sri-lanka";

function rejectBlankNumber(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return NaN;
  }
  return value;
}

export const RESERVED_SLUGS = [
  "dashboard",
  "sign-in",
  "sign-up",
  "booking",
  "bookings",
  "services",
  "schedule",
  "settings",
  "calendar",
  "clients",
  "payments",
  "api",
  "admin",
  "onboarding",
] as const;

const RESERVED_SLUG_SET = new Set<string>(RESERVED_SLUGS);

const SUPPORTED_TIMEZONES = new Set<string>([
  "UTC",
  ...(typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : []),
]);

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(80, "Display name must be at most 80 characters."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Booking URL slug must be at least 3 characters.")
    .max(40, "Booking URL slug must be at most 40 characters.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and single hyphens only (no leading or trailing hyphen)."
    )
    .refine(
      (value) => !RESERVED_SLUG_SET.has(value),
      "This booking URL slug is reserved."
    ),
  timezone: z
    .string()
    .trim()
    .min(1, "Timezone is required.")
    .refine(
      (value) => SUPPORTED_TIMEZONES.has(value),
      "Please select a valid IANA timezone."
    ),
  currency: z.enum(SUPPORTED_CURRENCIES, {
    error: "Please select a supported currency (LKR or USD).",
  }),
  cancellationNoticeHours: z.preprocess(
    rejectBlankNumber,
    z.coerce
      .number({ error: "Cancellation notice hours must be a valid number." })
      .int("Cancellation notice must be a whole number of hours.")
      .min(0, "Cancellation notice cannot be negative.")
      .max(168, "Cancellation notice must be at most 168 hours (7 days).")
  ),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val, ctx) => {
      if (!val || val.length === 0) {
        return null;
      }
      const normalized = normalizeSriLankanPhone(val);
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          message:
            "Enter a valid Sri Lankan mobile number (e.g., 077 123 4567 or +94 77 123 4567).",
        });
        return z.NEVER;
      }
      return normalized;
    }),
  bio: z
    .string()
    .trim()
    .max(300, "Bio must be at most 300 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  businessAddress: z
    .string()
    .trim()
    .max(200, "Business address must be at most 200 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  mapUrl: z
    .string()
    .trim()
    .max(500, "Google Maps URL is too long.")
    .optional()
    .nullable()
    .transform((val, ctx) => {
      if (!val || val.length === 0) {
        return null;
      }
      try {
        const parsedUrl = new URL(val);
        if (parsedUrl.protocol !== "https:") {
          ctx.addIssue({
            code: "custom",
            message: "Google Maps URL must start with https://.",
          });
          return z.NEVER;
        }
        return parsedUrl.toString();
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "Please enter a valid Google Maps URL.",
        });
        return z.NEVER;
      }
    }),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export type ProfileField =
  | "name"
  | "slug"
  | "timezone"
  | "currency"
  | "cancellationNoticeHours"
  | "phone"
  | "bio"
  | "businessAddress"
  | "mapUrl";

export type ProfileActionState = {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<Record<ProfileField, string>>;
};
