import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

const FEATURES = [
  {
    icon: QrCode,
    title: "WhatsApp & QR Booking Storefront",
    description:
      "Share a mobile-ready booking URL or printable PNG QR poster with LKR (Rs.) and USD pricing, session locations, and clear deposit terms.",
  },
  {
    icon: Clock,
    title: "Sri Lanka Timezone & Break Rules",
    description:
      "Run multi-interval schedules (e.g. lunch breaks), pre/post service buffers, minimum lead notice, and one-click Sri Lankan holiday closures.",
  },
  {
    icon: ShieldCheck,
    title: "Zero Double-Bookings & Atomic Moves",
    description:
      "Serializable PostgreSQL transactions block exact or partial overlaps across services while self-service reschedules never forfeit the original slot.",
  },
  {
    icon: Wallet,
    title: "Cash, Bank Transfer & Deposit Ledger",
    description:
      "Record cash receipts, bank slip references, deposits, and refunds against bookings while tracking collected revenue strictly separately from unpaid slots.",
  },
  {
    icon: Users,
    title: "Built-In Client CRM & PDPA Controls",
    description:
      "Automatically group repeat clients by mobile number or email, keep private provider notes, export CSV/JSON backups, and anonymize PII on request.",
  },
  {
    icon: MessageCircle,
    title: "Walk-In Entries & Durable Reminders",
    description:
      "Log phone, WhatsApp, and walk-in bookings directly into your Day/Week/Month/Agenda calendar alongside automated 24h and 1h reminder jobs.",
  },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Set up services & local rules",
    description:
      "Configure your booking slug, +94 WhatsApp number, LKR or USD service catalog, deposit policies, and weekly intervals.",
  },
  {
    step: "02",
    title: "Share your storefront or QR kit",
    description:
      "Download your teal desk QR poster or send direct WhatsApp booking links—no app download or client login required.",
  },
  {
    step: "03",
    title: "Manage bookings, CRM & ledger",
    description:
      "Handle calendar views, walk-ins, self-service guest manage links, cash/bank-transfer entries, and monthly analytics in one workspace.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-heading"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-primary-foreground shadow-xs">
              CF
            </span>
            <span>ClientFlow</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-in"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign In
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-up"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Get Started
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border bg-surface">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.14),transparent_70%)]"
          />
          <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-24">
            <Badge variant="teal" className="px-3 py-1 text-xs">
              Built for solo studios, tutors, consultants &amp; salons
            </Badge>

            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-heading sm:text-5xl">
              ClientFlow &mdash; Your business. Your schedule. Simplified.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Publish a mobile-first 4-step booking storefront with LKR &amp;
              USD pricing, share instant WhatsApp &amp; QR links, keep client
              CRM notes, and reconcile cash or bank-transfer payments without
              double-bookings.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/sign-up"
                className={buttonVariants({
                  variant: "primary",
                  size: "lg",
                  className: "w-full sm:w-auto",
                })}
              >
                <span>Start Free</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/sarah-jenkins"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "w-full sm:w-auto",
                })}
              >
                <CalendarCheck
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <span>Preview Demo Storefront</span>
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="features-heading"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="features-heading"
              className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl"
            >
              Everything independent businesses need after day one
            </h2>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Fast on mobile, strict about tenant isolation and slot integrity,
              and ready for real cash-and-transfer workflows.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="h-full">
                <CardContent className="flex h-full flex-col gap-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-heading">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      {description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="border-t border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2
                id="how-it-works-heading"
                className="text-2xl font-semibold tracking-tight text-heading sm:text-3xl"
              >
                How ClientFlow works
              </h2>
              <p className="mt-2 text-sm text-muted sm:text-base">
                Launch your booking page in five minutes and keep every client
                session organized.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {STEPS.map((item) => (
                <Card key={item.step} className="bg-background/60">
                  <CardContent>
                    <span className="inline-flex rounded-full bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold text-primary">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-3 text-base font-semibold text-heading">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted sm:flex-row sm:px-6">
          <p>ClientFlow &mdash; Service Booking &amp; Client Management</p>
          <div className="flex flex-wrap items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-in"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Sign In
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-up"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Get Started
            </a>
            <Link
              href="/sarah-jenkins"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Demo Storefront
            </Link>
            <Link
              href="/privacy"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Terms
            </Link>
            <Link
              href="/help"
              className="py-1 font-medium transition-colors hover:text-heading"
            >
              Help
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
