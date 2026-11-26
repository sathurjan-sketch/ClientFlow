import Link from "next/link";

const FEATURES = [
  {
    title: "Custom Booking Page",
    description:
      "Publish a clean personal booking link with your active services, pricing, and session durations in minutes.",
  },
  {
    title: "Timezone-Smart Availability",
    description:
      "Set recurring weekly hours once and let ClientFlow compute accurate, conflict-free slots in your timezone.",
  },
  {
    title: "Automated Confirmations & Dashboard",
    description:
      "Prevent double-bookings with serializable database checks, instant email receipts, and a unified bookings dashboard.",
  },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Create your profile & services",
    description:
      "Claim your unique booking slug, pick your timezone, and define the services you offer.",
  },
  {
    step: "02",
    title: "Set your weekly availability",
    description:
      "Choose the days and hours clients can book, with one-click weekday copying.",
  },
  {
    step: "03",
    title: "Share your link & manage bookings",
    description:
      "Clients pick open slots and receive instant confirmations while you track everything in one workspace.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            ClientFlow
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-in"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              Sign In
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-up"
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Get Started
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              Built for solo consultants, coaches, and service providers
            </span>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-100">
              Hassle-Free Service Booking &amp; Client Management
            </h1>
            <p className="mt-5 text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
              Share your personalized booking storefront, eliminate scheduling
              back-and-forth, and manage every client appointment from one clean
              dashboard.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/sign-up"
                className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Start Free
              </a>
              <Link
                href="/sarah-jenkins"
                className="inline-flex w-full items-center justify-center rounded-lg border border-zinc-300 bg-white px-6 py-3 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Preview Demo Storefront
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="features-heading"
          className="border-t border-zinc-200 bg-white py-16 sm:py-20 dark:border-zinc-800 dark:bg-zinc-900/50"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="features-heading" className="sr-only">
              Core Features
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {feature.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="how-it-works-heading"
              className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100"
            >
              How ClientFlow Works
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Go from setup to accepting client appointments in three simple
              steps.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-8 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
          <p>ClientFlow &mdash; Service Booking &amp; Client Management</p>
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-in"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Sign In
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/sign-up"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Get Started
            </a>
            <Link
              href="/sarah-jenkins"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Demo Storefront
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
