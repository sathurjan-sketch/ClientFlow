import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import {
  SignedInDashboardLink,
  SmartBackButton,
} from "@/components/public/SmartBackButton";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Privacy Policy (PDPA) | ClientFlow",
  description:
    "ClientFlow privacy notice aligned with Sri Lanka Personal Data Protection Act (PDPA) principles.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="light min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex items-center">
              <ClientFlowLogo variant="horizontal" theme="light" size="sm" />
            </Link>
            <SmartBackButton />
          </div>

          <div className="flex items-center gap-2.5">
            <SignedInDashboardLink />
            <Badge variant="primary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sri Lanka PDPA Aligned</span>
            </Badge>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1.5 w-full bg-primary" />
          <CardContent className="space-y-6 p-6 sm:p-8">
            <header className="space-y-2 border-b border-border pb-5">
              <h1 className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                Privacy Policy
              </h1>
              <p className="text-sm text-muted">
                Effective Date: November 2026 &middot; Sri Lanka Personal Data
                Protection Act (PDPA, Act No. 9 of 2022) Notice
              </p>
            </header>

            <section className="space-y-2 text-sm leading-relaxed text-heading">
              <h2 className="text-base font-semibold text-heading">
                1. Data We Collect for Service Booking
              </h2>
              <p className="text-muted">
                When clients book an appointment on a ClientFlow provider page,
                we collect the client&apos;s name, mobile phone number
                (including Sri Lankan WhatsApp numbers in +94 format), optional
                email address, and optional session notes submitted on the
                booking form. Service providers provide business contact
                details, service catalogs, weekly schedules, and payment ledger
                entries.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed text-heading">
              <h2 className="text-base font-semibold text-heading">
                2. Purpose Limitation &amp; WhatsApp Consent
              </h2>
              <p className="text-muted">
                Client contact data is processed strictly to schedule, confirm,
                reschedule, cancel, and remind clients about requested
                appointments, and to maintain appointment records for the chosen
                provider. ClientFlow never sells personal data or runs third-party
                advertising. Direct WhatsApp outreach can be toggled per client
                within the provider&apos;s CRM workspace.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed text-heading">
              <h2 className="text-base font-semibold text-heading">
                3. Third-Party Infrastructure &amp; Processors
              </h2>
              <ul className="list-disc space-y-1.5 pl-5 text-muted">
                <li>
                  <strong className="text-heading">Clerk:</strong> Manages
                  provider sign-in, authentication sessions, and account
                  security.
                </li>
                <li>
                  <strong className="text-heading">Neon PostgreSQL:</strong>{" "}
                  Stores encrypted transactional bookings, schedules, client CRM
                  notes, and payment records.
                </li>
                <li>
                  <strong className="text-heading">Vercel:</strong> Hosts the
                  application runtime and TLS-secured HTTPS transport.
                </li>
                <li>
                  <strong className="text-heading">Resend:</strong> Delivers
                  transactional booking confirmations, cancellation notices, and
                  scheduled email reminders.
                </li>
              </ul>
            </section>

            <section className="space-y-2 text-sm leading-relaxed text-heading">
              <h2 className="text-base font-semibold text-heading">
                4. Retention &amp; Security Controls
              </h2>
              <p className="text-muted">
                Provider workspaces are strictly isolated using server-side
                authorization checks on every read and write operation. Guest
                appointment management uses unguessable cryptographic tokens,
                and public booking endpoints enforce sliding-window rate limits
                and bot checks. Anonymized financial and ledger totals may be
                retained for legitimate tax and accounting reconciliation after
                personal identifiers are erased.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed text-heading">
              <h2 className="text-base font-semibold text-heading">
                5. PDPA Rights: Access, Correction &amp; Erasure
              </h2>
              <p className="text-muted">
                Under Sri Lanka&apos;s PDPA principles, clients and providers
                have the right to request access to personal data, rectification
                of inaccurate phone/email records, withdrawal of communication
                consent, and erasure of identifying personal information.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted">
                <li>
                  <strong className="text-heading">Providers:</strong> Use{" "}
                  <Link
                    href="/dashboard/settings"
                    className="font-semibold text-primary hover:underline"
                  >
                    Settings &rarr; Account &amp; Privacy
                  </Link>{" "}
                  to download a complete JSON data backup anytime, or use{" "}
                  <strong className="text-heading">
                    Clients &rarr; Erase Personal Data (PDPA)
                  </strong>{" "}
                  to irreversibly anonymize a client&apos;s name, phone, email,
                  and notes while keeping ledger totals intact.
                </li>
                <li>
                  <strong className="text-heading">Clients:</strong> Contact your
                  service provider via WhatsApp or email shown on your booking
                  confirmation page to request corrections or PDPA erasure.
                </li>
              </ul>
            </section>
          </CardContent>
        </Card>

        <PublicLegalFooter />
      </div>
    </main>
  );
}
