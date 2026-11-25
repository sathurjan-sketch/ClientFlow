const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Formats an integer price stored in cents into a display currency string.
 */
export function formatPriceFromCents(cents: number): string {
  if (!Number.isFinite(cents) || cents === 0) {
    return "Free";
  }

  return usdFormatter.format(cents / 100);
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
