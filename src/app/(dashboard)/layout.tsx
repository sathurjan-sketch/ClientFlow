import { cache, Suspense } from "react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { ExternalLink, Settings } from "lucide-react";
import {
  DashboardNav,
  WorkspaceBreadcrumb,
} from "@/components/dashboard/DashboardNav";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Skeleton } from "@/components/ui/Skeleton";
import { prisma } from "@/lib/prisma";

const getOptionalWorkspaceSummary = cache(
  async (): Promise<{ slug: string | null; name: string | null }> => {
    const { userId } = await auth();
    if (!userId) {
      return { slug: null, name: null };
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { slug: true, name: true },
    });

    return {
      slug: user?.slug ?? null,
      name: user?.name ?? null,
    };
  }
);

async function SidebarNavWithProfile() {
  const { slug, name } = await getOptionalWorkspaceSummary();
  return (
    <DashboardNav variant="sidebar" bookingSlug={slug} providerName={name} />
  );
}

async function MobileNavWithProfile() {
  const { slug, name } = await getOptionalWorkspaceSummary();
  return (
    <DashboardNav variant="mobile" bookingSlug={slug} providerName={name} />
  );
}

async function HeaderPublicLink() {
  const { slug } = await getOptionalWorkspaceSummary();
  if (!slug) {
    return null;
  }

  return (
    <Link
      href={`/${slug}`}
      className="hidden items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-heading transition-colors hover:border-primary/40 hover:text-primary sm:inline-flex"
    >
      <span className="max-w-[140px] truncate font-mono">/{slug}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function SidebarFallback() {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground lg:flex">
      <aside className="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface print:hidden">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-heading"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-xs font-bold text-primary-foreground shadow-xs">
              CF
            </span>
            <span>ClientFlow</span>
          </Link>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <Suspense fallback={<SidebarFallback />}>
            <SidebarNavWithProfile />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-base font-semibold tracking-tight text-heading"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-xs font-bold text-primary-foreground">
                CF
              </span>
              <span className="truncate">ClientFlow</span>
            </Link>
          </div>

          <div className="hidden min-w-0 lg:flex">
            <Suspense fallback={<Skeleton className="h-5 w-36" />}>
              <WorkspaceBreadcrumb />
            </Suspense>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggle variant="dropdown" />
            <Suspense fallback={null}>
              <HeaderPublicLink />
            </Suspense>
            <Link
              href="/dashboard/settings"
              aria-label="Workspace settings"
              title="Workspace settings"
              className="hidden h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-heading sm:inline-flex"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Link>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <Suspense fallback={null}>
        <MobileNavWithProfile />
      </Suspense>
    </div>
  );
}
