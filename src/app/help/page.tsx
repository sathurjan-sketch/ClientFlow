import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import {
  SignedInDashboardLink,
  SmartBackButton,
} from "@/components/public/SmartBackButton";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Help & Support Guide | ClientFlow",
  description:
    "Setup walkthroughs, WhatsApp and QR sharing, manual bookings, payment tracking, and PDPA data controls.",
};

export default function HelpGuidePage() {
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
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Support Guide</span>
            </Badge>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1.5 w-full bg-primary" />
          <CardContent className="space-y-6 p-6 sm:p-8">
            <header className="space-y-2 border-b border-border pb-5">
              <h1 className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                ClientFlow Help &amp; Quick Start Guide
              </h1>
              <p className="text-sm text-muted">
                Everything you need to set up bookings in Sri Lanka (`LKR` /
                `Asia/Colombo`), manage walk-in clients, and track cash or bank
                transfer payments.
              </p>
            </header>

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-heading">
                  1. Five-Minute Provider Setup
                </h2>
              </div>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
                <li>
                  Open{" "}
                  <strong className="text-heading">
                    Dashboard &rarr; Settings
                  </strong>{" "}
                  to set your custom booking slug (e.g.{" "}
                  <code>/your-studio</code>), WhatsApp mobile (`077...`), business
                  address, and default currency (`LKR` or `USD`).
                </li>
                <li>
                  Create active services under{" "}
                  <strong className="text-heading">Services</strong> with
                  duration presets, buffer times, and payment terms (`Pay Later`,
                  `Deposit Required`, or `Full Payment at Session`).
                </li>
                <li>
                  Set weekly intervals (including lunch breaks) and block Poya
                  or Sri Lankan holidays under{" "}
                  <strong className="text-heading">Schedule</strong>.
                </li>
              </ol>
            </section>

            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-center gap-2">
                <MessageCircle
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-heading">
                  2. WhatsApp &amp; QR Sharing Kit
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                On your Overview dashboard and Services page, click{" "}
                <strong className="text-heading">WhatsApp Share</strong> to send
                clients directly to your live storefront, or download your
                printable PNG QR code card for clinic desks and reception counters.
              </p>
            </section>

            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-heading">
                  3. Manual Walk-In Bookings &amp; Atomic Rescheduling
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Need to add a phone call, WhatsApp chat, or walk-in booking?
                Click <strong className="text-heading">New Booking</strong> from
                Overview, Bookings, or Calendar. If a client needs another time,
                use <strong className="text-heading">Reschedule</strong> in the
                booking details modal—or let clients use their self-service manage
                link—and your original slot stays protected if the new time is
                unavailable.
              </p>
            </section>

            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-center gap-2">
                <CreditCard
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-heading">
                  4. Recording Cash, Bank Transfers &amp; Deposits
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Dashboard <strong className="text-heading">Recorded Revenue</strong>{" "}
                only counts confirmed ledger transactions (`Payments + Deposits
                - Refunds`) and never inflates metrics with unpaid bookings. Open
                any booking or go to{" "}
                <strong className="text-heading">Payments</strong> to log cash
                receipts or bank transfer slip references; booking status updates
                automatically from `Unpaid` &rarr; `Deposit Paid` &rarr; `Paid`.
              </p>
            </section>

            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-heading">
                  5. Backups &amp; PDPA Data Troubleshooting
                </h2>
              </div>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
                <li>
                  <strong className="text-heading">Full JSON Backup:</strong>{" "}
                  Go to Settings &rarr; Account &amp; Privacy to download your
                  complete provider backup anytime.
                </li>
                <li>
                  <strong className="text-heading">PDPA Client Erasure:</strong>{" "}
                  Open Clients &rarr; Profile &amp; Notes &rarr; Erase Personal
                  Data (PDPA) to scrub client name, phone, email, and notes
                  while retaining anonymous ledger amounts.
                </li>
                <li>
                  <strong className="text-heading">
                    Why aren&apos;t slots showing?
                  </strong>{" "}
                  Check that the service is Active, the weekday is enabled in
                  Schedule, the date is not blocked by a holiday override, and
                  existing bookings or service buffers don&apos;t cover the
                  window.
                </li>
              </ul>
            </section>

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
              <Link
                href="/dashboard"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Go to Dashboard
              </Link>
              <Link
                href="/sarah-jenkins"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                View Live Demo Storefront
              </Link>
            </div>
          </CardContent>
        </Card>

        <PublicLegalFooter />
      </div>
    </main>
  );
}
