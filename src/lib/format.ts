const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const lkrWholeFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const lkrDecimalFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an integer price stored in minor units (cents) into "Rs. 3,500" (LKR) or "$75.00" (USD).
 */
export function formatPriceFromCents(
  cents: number,
  currency: string = "LKR"
): string {
  if (!Number.isFinite(cents) || cents === 0) {
    return "Free";
  }

  const normalizedCurrency = currency.trim().toUpperCase();
  const majorAmount = cents / 100;

  if (normalizedCurrency === "USD") {
    return usdFormatter.format(majorAmount);
  }

  const hasFraction = Math.abs(cents % 100) !== 0;
  const formattedNumber = hasFraction
    ? lkrDecimalFormatter.format(majorAmount)
    : lkrWholeFormatter.format(majorAmount);

  return `Rs. ${formattedNumber}`;
}

/**
 * Formats a duration in minutes into a human-readable string (e.g. "30 mins", "1 hr", "1 hr 30 mins").
 */
export function formatDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;

  const hourPart =
    hours > 0 ? `${hours} ${hours === 1 ? "hr" : "hrs"}` : "";
  const minutePart =
    remainingMinutes > 0
      ? `${remainingMinutes} ${remainingMinutes === 1 ? "min" : "mins"}`
      : "";

  if (hourPart && minutePart) {
    return `${hourPart} ${minutePart}`;
  }

  return hourPart || minutePart || "0 mins";
}
