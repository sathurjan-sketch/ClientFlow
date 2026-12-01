import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import {
  SignedInDashboardLink,
  SmartBackButton,
} from "@/components/public/SmartBackButton";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Terms of Service | ClientFlow",
  description:
    "ClientFlow terms of service governing service providers, client bookings, and payment recording.",
};

export default function TermsOfServicePage() {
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
            <Badge variant="outline">
              <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Terms</span>
            </Badge>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1.5 w-full bg-primary" />
          <CardContent className="space-y-6 p-6 sm:p-8">
            <header className="space-y-2 border-b border-border pb-5">
              <h1 className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                Terms of Service
              </h1>
              <p className="text-sm text-muted">
                Effective Date: November 2026 &middot; ClientFlow SaaS
                Scheduling Platform
              </p>
            </header>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-semibold text-heading">
                1. Platform Role
              </h2>
              <p className="text-muted">
                ClientFlow provides online appointment scheduling, availability
                management, client CRM records, and manual payment tracking
                software for independent professionals and businesses. Each
                provider operates independently and is solely responsible for
                the quality, safety, licensing, and fulfillment of booked
                services.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-semibold text-heading">
                2. Provider Account &amp; Schedule Accuracy
              </h2>
              <p className="text-muted">
                Providers must keep service durations, fees (`LKR` or `USD`),
                weekly hours, Sri Lankan holiday closures, and cancellation
                notice windows up to date. Providers are responsible for
                safeguarding their authentication credentials and honoring
                confirmed appointments.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-semibold text-heading">
                3. Independent Payment Collection &amp; Deposits
              </h2>
              <p className="text-muted">
                ClientFlow does not process, hold, clear, or custody client funds
                as a financial intermediary. Cash payments, bank transfers, and
                advance deposits are collected directly between the client and
                the service provider outside the platform. ClientFlow&apos;s
                payment ledger logs payment status and receipts strictly for the
                provider&apos;s bookkeeping.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-semibold text-heading">
                4. Client Bookings &amp; Cancellations
              </h2>
              <p className="text-muted">
                Clients agree to submit accurate contact information when
                reserving slots and to use self-service reschedule/cancel links
                within the provider&apos;s stated notice period. Repeated
                no-shows or abusive submissions may be restricted by the
                provider or blocked by automated rate limits.
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-semibold text-heading">
                5. Acceptable Use
              </h2>
              <p className="text-muted">
                Automated scraping, spam booking submissions, unauthorized
                probing of management links or APIs, and unlawful use of client
                personal data in violation of applicable privacy laws (including
                Sri Lanka&apos;s PDPA) are strictly prohibited.
              </p>
            </section>
          </CardContent>
        </Card>

        <PublicLegalFooter />
      </div>
    </main>
  );
}
