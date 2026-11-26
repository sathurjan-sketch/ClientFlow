import { Suspense } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { DashboardNav } from "@/components/dashboard/DashboardNav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-50 dark:bg-zinc-950 md:flex">
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-zinc-200 md:bg-white dark:md:border-zinc-800 dark:md:bg-zinc-900">
        <div className="flex h-16 items-center border-b border-zinc-200 px-6 dark:border-zinc-800">
          <Link
            href="/dashboard"
            className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            ClientFlow
          </Link>
        </div>
        <div className="flex-1 p-4">
          <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />}>
            <DashboardNav variant="sidebar" />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-zinc-200 bg-white px-4 sm:px-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3 md:hidden">
            <Suspense fallback={<div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800" />}>
              <DashboardNav variant="mobile" />
            </Suspense>
            <Link
              href="/dashboard"
              className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              ClientFlow
            </Link>
          </div>
          <p className="hidden text-sm font-medium text-zinc-500 dark:text-zinc-400 md:block">
            Provider Workspace
          </p>
          <UserButton />
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
