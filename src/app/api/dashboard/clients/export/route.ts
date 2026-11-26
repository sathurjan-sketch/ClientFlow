import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { getProviderCrmClients } from "@/lib/crm";
import { formatPriceFromCents } from "@/lib/format";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import { formatSriLankanPhone } from "@/lib/sri-lanka";

/**
 * Sanitizes a single CSV cell against spreadsheet formula injection (=, +, -, @, tab, CR)
 * and applies RFC 4180 double-quote escaping.
 */
export function sanitizeCsvCell(
  raw: string | number | boolean | null | undefined
): string {
  let value = raw === null || raw === undefined ? "" : String(raw);
  if (/^[=+\-@\t\r]/.test(value)) {
    value = `'${value}`;
  }
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await requireCurrentUser();
  const clients = await getProviderCrmClients(user.id);

  const header = [
    "Client Name",
    "Phone",
    "Email",
    "WhatsApp Opt-In",
    "Total Bookings",
    "Completed Visits",
    "Cancelled",
    "No-Show",
    "Returning Client",
    "Recorded Spending (LKR)",
    "Recorded Spending (USD)",
    "Last Visit",
    "Next Appointment",
    "Private Notes",
  ]
    .map(sanitizeCsvCell)
    .join(",");

  const rows = clients.map((client) => {
    const lastVisit = client.lastVisitIso
      ? formatDateWithDayDDMMYYYY(new Date(client.lastVisitIso), user.timezone)
      : "";
    const nextAppt = client.nextBooking
      ? `${formatDateWithDayDDMMYYYY(
          new Date(client.nextBooking.startTimeIso),
          user.timezone
        )} ${formatUtcTimeInZone(
          new Date(client.nextBooking.startTimeIso),
          user.timezone
        )} (${client.nextBooking.serviceTitle})`
      : "";

    return [
      client.displayName,
      formatSriLankanPhone(client.phone),
      client.email ?? "",
      client.whatsappOptIn ? "Yes" : "No",
      client.totalBookings,
      client.completedVisits,
      client.cancelledCount,
      client.noShowCount,
      client.isReturning ? "Yes" : "No",
      client.recordedSpendingLkr > 0
        ? formatPriceFromCents(client.recordedSpendingLkr, "LKR")
        : "Rs. 0",
      client.recordedSpendingUsd > 0
        ? formatPriceFromCents(client.recordedSpendingUsd, "USD")
        : "$0.00",
      lastVisit,
      nextAppt,
      client.privateNotes ?? "",
    ]
      .map(sanitizeCsvCell)
      .join(",");
  });

  const csvBody = [header, ...rows].join("\r\n");

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="clientflow-clients.csv"',
      "Cache-Control": "no-store",
    },
  });
}
