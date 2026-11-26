import { Resend } from "resend";
import type { NotificationStatus } from "@/generated/prisma/client";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { formatDateWithDayDDMMYYYY, formatUtcTimeInZone } from "@/lib/slots";
import { formatSriLankanPhone } from "@/lib/sri-lanka";

export type EmailDeliveryOutcome = {
  status: NotificationStatus;
  error?: string;
};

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

async function sendSingleEmail(
  client: { resend: Resend; from: string },
  params: { to: string; subject: string; html: string }
): Promise<EmailDeliveryOutcome> {
  try {
    const response = await client.resend.emails.send({
      from: client.from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });

    if (response.error) {
      return {
        status: "FAILED",
        error: `${response.error.name}: ${response.error.message}`.slice(0, 240),
      };
    }

    return { status: "SENT" };
  } catch (err) {
    return {
      status: "FAILED",
      error:
        err instanceof Error
          ? err.message.slice(0, 240)
          : "Unexpected email dispatch failure",
    };
  }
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
}): Promise<{
  clientOutcome: EmailDeliveryOutcome;
  providerOutcome: EmailDeliveryOutcome;
}> {
  const client = getEmailClient();
  if (!client) {
    return {
      clientOutcome: {
        status: "SKIPPED",
        error: params.clientEmail
          ? "RESEND_API_KEY not configured"
          : "No client email address provided",
      },
      providerOutcome: {
        status: "SKIPPED",
        error: "RESEND_API_KEY not configured",
      },
    };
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

  const [clientOutcome, providerOutcome] = await Promise.all([
    clientEmail
      ? sendSingleEmail(client, {
          to: clientEmail,
          subject: isRescheduled
            ? `Appointment Rescheduled: ${serviceTitle} with ${providerName}`
            : `Booking Confirmed: ${serviceTitle} with ${providerName}`,
          html: clientHtml,
        })
      : Promise.resolve<EmailDeliveryOutcome>({
          status: "SKIPPED",
          error: "No client email address provided",
        }),
    sendSingleEmail(client, {
      to: providerEmail,
      subject: isRescheduled
        ? `Booking Rescheduled: ${serviceTitle} with ${clientName}`
        : `New Booking: ${serviceTitle} with ${clientName}`,
      html: providerHtml,
    }),
  ]);

  return { clientOutcome, providerOutcome };
}

export async function sendBookingCancellationEmail(params: {
  clientName: string;
  clientEmail: string | null;
  serviceTitle: string;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerTimezone: string;
}): Promise<EmailDeliveryOutcome> {
  if (!params.clientEmail) {
    return {
      status: "SKIPPED",
      error: "No client email address provided",
    };
  }

  const client = getEmailClient();
  if (!client) {
    return {
      status: "SKIPPED",
      error: "RESEND_API_KEY not configured",
    };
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

  return sendSingleEmail(client, {
    to: clientEmail,
    subject: `Appointment Cancelled: ${serviceTitle} with ${providerName}`,
    html,
  });
}

export async function sendBookingReminderEmail(params: {
  bookingId: string;
  manageToken: string;
  clientName: string;
  clientEmail: string;
  serviceTitle: string;
  durationInMinutes: number;
  startTime: Date;
  endTime: Date;
  providerName: string;
  providerTimezone: string;
  reminderWindowLabel: string;
}): Promise<EmailDeliveryOutcome> {
  const client = getEmailClient();
  if (!client) {
    return {
      status: "SKIPPED",
      error: "RESEND_API_KEY not configured",
    };
  }

  const {
    bookingId,
    manageToken,
    clientName,
    clientEmail,
    serviceTitle,
    durationInMinutes,
    startTime,
    endTime,
    providerName,
    providerTimezone,
    reminderWindowLabel,
  } = params;

  const dateLabel = formatDateWithDayDDMMYYYY(startTime, providerTimezone);
  const startLabel = formatUtcTimeInZone(startTime, providerTimezone);
  const endLabel = formatUtcTimeInZone(endTime, providerTimezone);
  const durationLabel = formatDuration(durationInMinutes);

  const safeClientName = escapeHtml(clientName);
  const safeServiceTitle = escapeHtml(serviceTitle);
  const safeProviderName = escapeHtml(providerName);
  const safeDateLabel = escapeHtml(dateLabel);
  const safeTimeRange = escapeHtml(`${startLabel} - ${endLabel}`);
  const safeTimezone = escapeHtml(providerTimezone);
  const safeBookingId = escapeHtml(bookingId);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const manageUrl = appUrl
    ? `${appUrl}/booking/manage/${encodeURIComponent(manageToken)}`
    : null;

  const html = `
    <div style="font-family: Arial, sans-serif; color: #101828; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 8px; color: #0F766E;">Upcoming Appointment Reminder</h2>
      <p>Hi ${safeClientName},</p>
      <p>This is a friendly reminder for your upcoming appointment with <strong>${safeProviderName}</strong> (${escapeHtml(reminderWindowLabel)}).</p>
      <div style="border: 1px solid #E4E7EC; border-radius: 10px; padding: 16px; margin: 16px 0; background: #F6F8FA;">
        <p style="margin: 4px 0;"><strong>Service:</strong> ${safeServiceTitle} (${escapeHtml(durationLabel)})</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${safeDateLabel}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${safeTimeRange} (${safeTimezone})</p>
        <p style="margin: 4px 0;"><strong>Reference:</strong> ${safeBookingId}</p>
      </div>
      ${
        manageUrl
          ? `<p><a href="${escapeHtml(manageUrl)}" style="color: #0F766E; font-weight: 600;">Reschedule or Cancel Booking</a></p>`
          : ""
      }
    </div>
  `;

  return sendSingleEmail(client, {
    to: clientEmail,
    subject: `Reminder: ${serviceTitle} with ${providerName} on ${dateLabel}`,
    html,
  });
}
