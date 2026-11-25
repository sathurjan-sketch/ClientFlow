import { Suspense } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { requireCurrentUser } from "@/lib/auth";

async function DashboardContent() {
  const user = await requireCurrentUser();

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Welcome{user.name ? `, ${user.name}` : ""}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {user.email} &middot; Timezone: {user.timezone}
            </p>
          </div>
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Profile Settings
          </Link>
        </div>
      </section>

      {!user.slug ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Complete your public booking profile
              </h3>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300/90">
                Set a unique booking slug so clients can view your services and
                schedule appointments.
              </p>
            </div>
            <Link
              href="/dashboard/settings"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
            >
              Set Booking URL
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Public Booking Link
          </p>
          <p className="mt-1 font-mono text-sm text-zinc-900 dark:text-zinc-100">
            /{user.slug}
          </p>
        </section>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="h-6 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2 h-4 w-64 rounded bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              ClientFlow
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link
                href="/dashboard"
                className="font-medium text-zinc-900 dark:text-zinc-100"
              >
                Overview
              </Link>
              <Link
                href="/dashboard/settings"
                className="text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Settings
              </Link>
            </nav>
          </div>
          <UserButton />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent />
        </Suspense>
      </main>
    </div>
  );
}
