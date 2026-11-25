import { z } from "zod";

export const RESERVED_SLUGS = [
  "dashboard",
  "sign-in",
  "sign-up",
  "booking",
  "bookings",
  "services",
  "schedule",
  "settings",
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
});

export type ProfileInput = z.infer<typeof profileSchema>;

export type ProfileActionState = {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<Record<"name" | "slug" | "timezone", string>>;
};
