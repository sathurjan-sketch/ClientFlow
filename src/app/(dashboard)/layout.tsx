import { cache, Suspense } from "react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { ExternalLink } from "lucide-react";
import { DashboardNav } from "@/components/dashboard/DashboardNav";
import { Skeleton } from "@/components/ui/Skeleton";
import { prisma } from "@/lib/prisma";

const getOptionalBookingSlug = cache(async (): Promise<string | null> => {
  const { userId } = await auth();
  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { slug: true },
  });

  return user?.slug ?? null;
});

async function SidebarNavWithSlug() {
  const bookingSlug = await getOptionalBookingSlug();
  return <DashboardNav variant="sidebar" bookingSlug={bookingSlug} />;
}

async function MobileNavWithSlug() {
  const bookingSlug = await getOptionalBookingSlug();
  return <DashboardNav variant="mobile" bookingSlug={bookingSlug} />;
}

async function HeaderPublicLink() {
  const bookingSlug = await getOptionalBookingSlug();
  if (!bookingSlug) {
    return null;
  }

  return (
    <Link
      href={`/${bookingSlug}`}
      className="hidden items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-heading transition-colors hover:border-primary/40 hover:text-primary sm:inline-flex"
    >
      <span className="truncate font-mono">/{bookingSlug}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function SidebarFallback() {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background md:flex">
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface lg:w-[240px] print:hidden">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-heading"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-primary-foreground shadow-xs">
              CF
            </span>
            <span>ClientFlow</span>
          </Link>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <Suspense fallback={<SidebarFallback />}>
            <SidebarNavWithSlug />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6 print:hidden">
          <div className="flex items-center gap-2.5 md:hidden">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-base font-semibold tracking-tight text-heading"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-primary-foreground">
                CF
              </span>
              <span>ClientFlow</span>
            </Link>
          </div>
          <p className="hidden text-sm font-medium text-muted md:block">
            Provider Workspace
          </p>

          <div className="flex items-center gap-3">
            <Suspense fallback={null}>
              <HeaderPublicLink />
            </Suspense>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10 lg:px-8">
          {children}
        </main>
      </div>

      <Suspense fallback={null}>
        <MobileNavWithSlug />
      </Suspense>
    </div>
  );
}
