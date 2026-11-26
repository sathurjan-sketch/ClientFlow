import { Resend } from "resend";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import { formatSriLankanPhone } from "@/lib/sri-lanka";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
  manageToken: string;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  clientNotes: string | null;
  serviceTitle: string;
  durationInMinutes: number;
  currency: string;
  priceInCents: number;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerEmail: string;
  providerTimezone: string;
  eventType?: "BOOKED" | "RESCHEDULED";
}): Promise<void> {
  const client = getEmailClient();
  if (!client) {
    return;
  }

  const {
    bookingId,
    manageToken,
    clientName,
    clientPhone,
    clientEmail,
    clientNotes,
    serviceTitle,
    durationInMinutes,
    currency,
    priceInCents,
    startTime,
    endTime,
    providerName,
    providerEmail,
    providerTimezone,
    eventType = "BOOKED",
  } = params;

  const isRescheduled = eventType === "RESCHEDULED";
  const dateLabel = formatDateWithDayDDMMYYYY(startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(endTime, providerTimezone);
  const durationLabel = formatDuration(durationInMinutes);
  const priceLabel = formatPriceFromCents(priceInCents, currency);

  const contactSummary = [
    clientPhone ? formatSriLankanPhone(clientPhone) : null,
    clientEmail,
  ]
    .filter(Boolean)
    .join(" / ");

  const safeClientName = escapeHtml(clientName);
  const safeContactSummary = escapeHtml(contactSummary || "No contact info");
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
  const manageUrl = appUrl
    ? `${appUrl}/booking/manage/${encodeURIComponent(manageToken)}`
    : null;

  const clientHeading = isRescheduled
    ? "Appointment Rescheduled"
    : "Booking Confirmed";
  const clientLead = isRescheduled
    ? `Your appointment with <strong>${safeProviderName}</strong> has been updated to a new date and time.`
    : `Your appointment with <strong>${safeProviderName}</strong> is confirmed.`;

  const clientHtml = `
    <div style="font-family: Arial, sans-serif; color: #101828; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px; color: #0F766E;">${clientHeading}</h2>
      <p>Hi ${safeClientName},</p>
      <p>${clientLead}</p>
      <div style="border: 1px solid #E4E7EC; border-radius: 10px; padding: 16px; margin: 16px 0; background: #F6F8FA;">
        <p style="margin: 4px 0;"><strong>Service:</strong> ${safeServiceTitle} (${safeDuration} &middot; ${safePrice})</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
        <p style="margin: 4px 0;"><strong>Reference:</strong> ${safeBookingId}</p>
        ${safeNotes ? `<p style="margin: 8px 0 0;"><strong>Notes:</strong> ${safeNotes}</p>` : ""}
      </div>
      ${
        confirmationUrl || manageUrl
          ? `<p style="margin-top: 12px;">
              ${confirmationUrl ? `<a href="${escapeHtml(confirmationUrl)}" style="color: #0F766E; font-weight: 600; margin-right: 16px;">View Receipt</a>` : ""}
              ${manageUrl ? `<a href="${escapeHtml(manageUrl)}" style="color: #0F766E; font-weight: 600;">Reschedule or Cancel</a>` : ""}
            </p>`
          : ""
      }
    </div>
  `;

  const providerHeading = isRescheduled
    ? "Booking Rescheduled"
    : "New Booking Received";

  const providerHtml = `
    <div style="font-family: Arial, sans-serif; color: #101828; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px; color: #0F766E;">${providerHeading}</h2>
      <p>Hi ${safeProviderName},</p>
      <p><strong>${safeClientName}</strong> (${safeContactSummary}) ${isRescheduled ? "rescheduled" : "booked"} <strong>${safeServiceTitle}</strong>.</p>
      <div style="border: 1px solid #E4E7EC; border-radius: 10px; padding: 16px; margin: 16px 0; background: #F6F8FA;">
        <p style="margin: 4px 0;"><strong>Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
        <p style="margin: 4px 0;"><strong>Duration / Price:</strong> ${safeDuration} &middot; ${safePrice}</p>
        <p style="margin: 4px 0;"><strong>Reference:</strong> ${safeBookingId}</p>
        ${safeNotes ? `<p style="margin: 8px 0 0;"><strong>Client Notes:</strong> ${safeNotes}</p>` : ""}
      </div>
    </div>
  `;

  try {
    const sends: Array<ReturnType<typeof client.resend.emails.send>> = [
      client.resend.emails.send({
        from: client.from,
        to: providerEmail,
        subject: isRescheduled
          ? `Booking Rescheduled: ${serviceTitle} with ${clientName}`
          : `New Booking: ${serviceTitle} with ${clientName}`,
        html: providerHtml,
      }),
    ];

    if (clientEmail) {
      sends.unshift(
        client.resend.emails.send({
          from: client.from,
          to: clientEmail,
          subject: isRescheduled
            ? `Appointment Rescheduled: ${serviceTitle} with ${providerName}`
            : `Booking Confirmed: ${serviceTitle} with ${providerName}`,
          html: clientHtml,
        })
      );
    }

    const results = await Promise.allSettled(sends);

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
  clientEmail: string | null;
  serviceTitle: string;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerTimezone: string;
}): Promise<void> {
  if (!params.clientEmail) {
    return;
  }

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

  const dateLabel = formatDateWithDayDDMMYYYY(startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(endTime, providerTimezone);

  const safeClientName = escapeHtml(clientName);
  const safeServiceTitle = escapeHtml(serviceTitle);
  const safeProviderName = escapeHtml(providerName);
  const safeDateLabel = escapeHtml(dateLabel);
  const safeTimeRange = escapeHtml(`${startLabel} - ${endLabel}`);
  const safeTimezone = escapeHtml(providerTimezone);

  const html = `
    <div style="font-family: Arial, sans-serif; color: #101828; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px; color: #0F766E;">Appointment Cancelled</h2>
      <p>Hi ${safeClientName},</p>
      <p>Your appointment for <strong>${safeServiceTitle}</strong> with <strong>${safeProviderName}</strong> has been cancelled.</p>
      <div style="border: 1px solid #E4E7EC; border-radius: 10px; padding: 16px; margin: 16px 0; background: #F6F8FA;">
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
