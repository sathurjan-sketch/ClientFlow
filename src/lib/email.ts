import { Resend } from "resend";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { formatUtcTimeInZone } from "@/lib/slots";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAppointmentDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeZone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeZone: "UTC",
    }).format(date);
  }
}

function getEmailClient(): { resend: Resend; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY not configured; skipping email dispatch.");
    return null;
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "ClientFlow <onboarding@resend.dev>";

  return {
    resend: new Resend(apiKey),
    from,
  };
}

export async function sendBookingConfirmationEmails(params: {
  bookingId: string;
  clientName: string;
  clientEmail: string;
  clientNotes: string | null;
  serviceTitle: string;
  durationInMinutes: number;
  priceInCents: number;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerEmail: string;
  providerTimezone: string;
}): Promise<void> {
  const client = getEmailClient();
  if (!client) {
    return;
  }

  const {
    bookingId,
    clientName,
    clientEmail,
    clientNotes,
    serviceTitle,
    durationInMinutes,
    priceInCents,
    startTime,
    endTime,
    providerName,
    providerEmail,
    providerTimezone,
  } = params;

  const dateLabel = formatAppointmentDate(startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(endTime, providerTimezone);
  const durationLabel = formatDuration(durationInMinutes);
  const priceLabel = formatPriceFromCents(priceInCents);

  const safeClientName = escapeHtml(clientName);
  const safeClientEmail = escapeHtml(clientEmail);
  const safeServiceTitle = escapeHtml(serviceTitle);
  const safeProviderName = escapeHtml(providerName);
  const safeTimezone = escapeHtml(providerTimezone);
  const safeDateLabel = escapeHtml(dateLabel);
  const safeTimeRange = escapeHtml(`${startLabel} - ${endLabel}`);
  const safeDuration = escapeHtml(durationLabel);
  const safePrice = escapeHtml(priceLabel);
  const safeBookingId = escapeHtml(bookingId);
  const safeNotes = clientNotes ? escapeHtml(clientNotes) : null;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const confirmationUrl = appUrl
    ? `${appUrl}/booking/confirmation/${encodeURIComponent(bookingId)}`
    : null;

  const clientHtml = `
    <div style="font-family: Arial, sans-serif; color: #18181b; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px;">Booking Confirmed</h2>
      <p>Hi ${safeClientName},</p>
      <p>Your appointment with <strong>${safeProviderName}</strong> is confirmed.</p>
      <div style="border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin: 16px 0; background: #fafafa;">
        <p style="margin: 4px 0;"><strong>Service:</strong> ${safeServiceTitle} (${safeDuration} &middot; ${safePrice})</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
        <p style="margin: 4px 0;"><strong>Reference:</strong> ${safeBookingId}</p>
        ${safeNotes ? `<p style="margin: 8px 0 0;"><strong>Notes:</strong> ${safeNotes}</p>` : ""}
      </div>
      ${
        confirmationUrl
          ? `<p><a href="${escapeHtml(confirmationUrl)}" style="color: #18181b; font-weight: 600;">View Booking Receipt</a></p>`
          : ""
      }
    </div>
  `;

  const providerHtml = `
    <div style="font-family: Arial, sans-serif; color: #18181b; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px;">New Booking Received</h2>
      <p>Hi ${safeProviderName},</p>
      <p><strong>${safeClientName}</strong> (${safeClientEmail}) booked <strong>${safeServiceTitle}</strong>.</p>
      <div style="border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin: 16px 0; background: #fafafa;">
        <p style="margin: 4px 0;"><strong>Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
        <p style="margin: 4px 0;"><strong>Duration / Price:</strong> ${safeDuration} &middot; ${safePrice}</p>
        <p style="margin: 4px 0;"><strong>Reference:</strong> ${safeBookingId}</p>
        ${safeNotes ? `<p style="margin: 8px 0 0;"><strong>Client Notes:</strong> ${safeNotes}</p>` : ""}
      </div>
    </div>
  `;

  try {
    const results = await Promise.allSettled([
      client.resend.emails.send({
        from: client.from,
        to: clientEmail,
        subject: `Booking Confirmed: ${serviceTitle} with ${providerName}`,
        html: clientHtml,
      }),
      client.resend.emails.send({
        from: client.from,
        to: providerEmail,
        subject: `New Booking: ${serviceTitle} with ${clientName}`,
        html: providerHtml,
      }),
    ]);

    for (const result of results) {
      if (result.status === "rejected") {
        console.error("[email] Failed to send confirmation email.");
      } else if (result.value.error) {
        console.error(
          "[email] Resend returned an error sending confirmation email:",
          result.value.error.name
        );
      }
    }
  } catch {
    console.error("[email] Unexpected error dispatching confirmation emails.");
  }
}

export async function sendBookingCancellationEmail(params: {
  clientName: string;
  clientEmail: string;
  serviceTitle: string;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerTimezone: string;
}): Promise<void> {
  const client = getEmailClient();
  if (!client) {
    return;
  }

  const {
    clientName,
    clientEmail,
    serviceTitle,
    startTime,
    endTime,
    providerName,
    providerTimezone,
  } = params;

  const dateLabel = formatAppointmentDate(startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(endTime, providerTimezone);

  const safeClientName = escapeHtml(clientName);
  const safeServiceTitle = escapeHtml(serviceTitle);
  const safeProviderName = escapeHtml(providerName);
  const safeDateLabel = escapeHtml(dateLabel);
  const safeTimeRange = escapeHtml(`${startLabel} - ${endLabel}`);
  const safeTimezone = escapeHtml(providerTimezone);

  const html = `
    <div style="font-family: Arial, sans-serif; color: #18181b; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px;">Appointment Cancelled</h2>
      <p>Hi ${safeClientName},</p>
      <p>Your appointment for <strong>${safeServiceTitle}</strong> with <strong>${safeProviderName}</strong> has been cancelled.</p>
      <div style="border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin: 16px 0; background: #fafafa;">
        <p style="margin: 4px 0;"><strong>Original Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Original Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
      </div>
      <p>If you would like to reschedule, please visit ${safeProviderName}&apos;s booking page.</p>
    </div>
  `;

  try {
    const response = await client.resend.emails.send({
      from: client.from,
      to: clientEmail,
      subject: `Appointment Cancelled: ${serviceTitle} with ${providerName}`,
      html,
    });

    if (response.error) {
      console.error(
        "[email] Resend returned an error sending cancellation email:",
        response.error.name
      );
    }
  } catch {
    console.error("[email] Unexpected error dispatching cancellation email.");
  }
}
