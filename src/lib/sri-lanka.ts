export const SUPPORTED_CURRENCIES = ["LKR", "USD"] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const SERVICE_LOCATION_TYPES = [
  "IN_PERSON",
  "ONLINE",
  "CLIENT_LOCATION",
] as const;

export type ServiceLocationType = (typeof SERVICE_LOCATION_TYPES)[number];

export const SERVICE_PAYMENT_POLICIES = [
  "PAY_LATER",
  "DEPOSIT_REQUIRED",
  "FULL_PAYMENT",
] as const;

export type ServicePaymentPolicyType =
  (typeof SERVICE_PAYMENT_POLICIES)[number];

export function normalizeCurrency(
  currency: string | null | undefined
): CurrencyCode {
  return currency?.trim().toUpperCase() === "USD" ? "USD" : "LKR";
}

export function getServiceLocationLabel(
  locationType: string | null | undefined
): string {
  switch (locationType) {
    case "ONLINE":
      return "Online Session";
    case "CLIENT_LOCATION":
      return "Client Location";
    case "IN_PERSON":
    default:
      return "In-Person";
  }
}

export function getServicePaymentPolicyShortLabel(
  paymentPolicy: string | null | undefined
): string {
  switch (paymentPolicy) {
    case "DEPOSIT_REQUIRED":
      return "Deposit Required";
    case "FULL_PAYMENT":
      return "Full Payment at Session";
    case "PAY_LATER":
    default:
      return "Pay Later (Cash / Bank Transfer)";
  }
}

export function getPaymentStatusLabel(
  status: string | null | undefined
): string {
  switch (status) {
    case "PAID":
      return "Paid";
    case "DEPOSIT_PAID":
      return "Deposit Paid";
    case "REFUND_PENDING":
      return "Refund Pending";
    case "REFUNDED":
      return "Refunded";
    case "UNPAID":
    default:
      return "Unpaid";
  }
}

export function getPaymentMethodLabel(
  method: string | null | undefined
): string {
  switch (method) {
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "ONLINE_DEPOSIT":
      return "Online Deposit";
    case "OTHER":
      return "Other";
    case "CASH":
    default:
      return "Cash";
  }
}

export function getPaymentEntryTypeLabel(
  entryType: string | null | undefined
): string {
  switch (entryType) {
    case "DEPOSIT":
      return "Deposit";
    case "REFUND":
      return "Refund";
    case "PAYMENT":
    default:
      return "Payment";
  }
}

/**
 * Normalizes Sri Lankan mobile numbers to E.164 "+947XXXXXXXX" format.
 * Accepts "07XXXXXXXX", "+947XXXXXXXX", and "947XXXXXXXX" (with spaces, dashes, or parentheses).
 */
export function normalizeSriLankanPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s()-]+/g, "");
  if (!cleaned) {
    return null;
  }

  if (/^07\d{8}$/.test(cleaned)) {
    return `+94${cleaned.slice(1)}`;
  }

  if (/^\+947\d{8}$/.test(cleaned)) {
    return cleaned;
  }

  if (/^947\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  return null;
}

/**
 * Normalizes client booking phone numbers: prefers Sri Lankan mobile normalization
 * and also permits valid international E.164 numbers (+[country][number]).
 */
export function normalizeClientPhone(raw: string): string | null {
  const lk = normalizeSriLankanPhone(raw);
  if (lk) {
    return lk;
  }

  const cleaned = raw.trim().replace(/[\s()-]+/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  return null;
}

/**
 * Formats normalized "+94771234567" as "+94 77 123 4567".
 */
export function formatSriLankanPhone(
  normalized: string | null | undefined
): string {
  if (!normalized) {
    return "";
  }

  const trimmed = normalized.trim();
  const match = /^\+94(7\d)(\d{3})(\d{4})$/.exec(trimmed);
  if (match) {
    return `+94 ${match[1]} ${match[2]} ${match[3]}`;
  }

  return trimmed;
}

/**
 * Builds a safe WhatsApp click-to-chat URL. Pass empty string for recipient phone
 * when opening a prefilled share sheet without a preselected contact.
 */
export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  const baseUrl = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  const trimmedText = text?.trim();
  if (!trimmedText) {
    return baseUrl;
  }

  return `${baseUrl}?text=${encodeURIComponent(trimmedText)}`;
}

/**
 * Builds a concise WhatsApp confirmation summary message for a booking receipt.
 */
export function buildBookingWhatsAppConfirmation(params: {
  serviceTitle: string;
  dateLabel: string;
  timeLabel: string;
  formattedPrice: string;
  confirmationUrl: string;
}): string {
  const {
    serviceTitle,
    dateLabel,
    timeLabel,
    formattedPrice,
    confirmationUrl,
  } = params;

  return `Your appointment is confirmed. ${serviceTitle} | ${dateLabel} | ${timeLabel} | ${formattedPrice}. Manage booking: ${confirmationUrl}`;
}
