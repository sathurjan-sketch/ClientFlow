"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  CalendarCheck,
  CalendarDays,
  Clock,
  CreditCard,
  LayoutDashboard,
  Loader2,
  MoreHorizontal,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Drawer } from "@/components/ui/Drawer";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

type NavGroup = {
  label: string;
  items: readonly NavItem[];
};

const SIDEBAR_NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
      { label: "Bookings", href: "/dashboard/bookings", icon: CalendarCheck },
      { label: "Clients", href: "/dashboard/clients", icon: Users },
    ],
  },
  {
    label: "Configure",
    items: [
      { label: "Services", href: "/dashboard/services", icon: Briefcase },
      { label: "Availability", href: "/dashboard/schedule", icon: Clock },
      { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS: readonly NavItem[] = SIDEBAR_NAV_GROUPS.flatMap(
  (group) => group.items
);

const MOBILE_PRIMARY_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Bookings", href: "/dashboard/bookings", icon: CalendarCheck },
];

const MOBILE_MORE_ITEMS: readonly NavItem[] = [
  { label: "Clients", href: "/dashboard/clients", icon: Users },
  { label: "Services", href: "/dashboard/services", icon: Briefcase },
  { label: "Availability", href: "/dashboard/schedule", icon: Clock },
  { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getCurrentPageLabel(pathname: string): string {
  const matched = ALL_NAV_ITEMS.find((item) =>
    isActiveRoute(pathname, item.href)
  );
  return matched?.label ?? "Overview";
}

function getInitials(name: string | null | undefined): string {
  const cleaned = name?.trim();
  if (!cleaned) return "PR";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function WorkspaceBreadcrumb() {
  const pathname = usePathname();
  const currentLabel = getCurrentPageLabel(pathname);

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-2 text-[13px]"
    >
      <Link
        href="/dashboard"
        className="font-medium text-muted transition-colors duration-150 hover:text-heading"
      >
        Workspace
      </Link>
      <span className="select-none text-muted/60" aria-hidden="true">
        /
      </span>
      <span className="font-semibold text-heading">{currentLabel}</span>
    </nav>
  );
}

type DashboardNavProps = {
  variant?: "sidebar" | "mobile";
  bookingSlug?: string | null;
  providerName?: string | null;
};

export function DashboardNav({
  variant = "sidebar",
  bookingSlug = null,
  providerName = null,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPath: string;
  } | null>(null);

  const isPendingSameSource = Boolean(
    pendingNav && pendingNav.fromPath === pathname
  );
  const effectivePath =
    isPendingSameSource && pendingNav ? pendingNav.href : pathname;

  function handleNavClick(href: string) {
    if (!isActiveRoute(pathname, href)) {
      setPendingNav({ href, fromPath: pathname });
    }
    setMoreOpen(false);
  }

  const initials = getInitials(providerName);
  const workspaceTitle = providerName?.trim() || "Provider Workspace";

  if (variant === "mobile") {
    const isMoreActive = MOBILE_MORE_ITEMS.some((item) =>
      isActiveRoute(effectivePath, item.href)
    );

    return (
      <>
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md lg:hidden print:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <ul className="grid grid-cols-4 items-stretch">
            {MOBILE_PRIMARY_ITEMS.map(({ label, href, icon: Icon }) => {
              const active = isActiveRoute(effectivePath, href);
              const navigatingHere =
                isPendingSameSource && pendingNav?.href === href;
              return (
                <li key={href} className="min-w-0">
                  <Link
                    href={href}
                    prefetch={true}
                    onClick={() => handleNavClick(href)}
                    className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? "font-semibold text-primary dark:text-white"
                        : "text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {navigatingHere ? (
                      <Loader2
                        className="h-5 w-5 shrink-0 animate-spin text-primary dark:text-white"
                        aria-hidden="true"
                      />
                    ) : (
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{label}</span>
                  </Link>
                </li>
              );
            })}

            <li className="min-w-0">
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  moreOpen || isMoreActive
                    ? "font-semibold text-primary dark:text-white"
                    : "text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <MoreHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">More</span>
              </button>
            </li>
          </ul>
        </nav>

        <Drawer
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          title="Workspace Menu"
          subtitle="ClientFlow"
        >
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <ClientFlowLogo variant="horizontal" theme="auto" size="xs" />
              </div>

              <div className="flex items-center gap-3 rounded-[10px] border border-border bg-surface-elevated/50 p-3 dark:border-white/12 dark:bg-white/[0.04]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-xs font-bold text-primary dark:border dark:border-white/15 dark:bg-white/[0.10] dark:text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-heading">
                    {workspaceTitle}
                  </p>
                  {bookingSlug ? (
                    <p className="truncate font-mono text-xs text-muted">
                      /{bookingSlug}
                    </p>
                  ) : null}
                </div>
              </div>

              <nav aria-label="Additional workspace sections" className="space-y-1">
                {MOBILE_MORE_ITEMS.map(({ label, href, icon: Icon }) => {
                  const active = isActiveRoute(effectivePath, href);
                  const navigatingHere =
                    isPendingSameSource && pendingNav?.href === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      prefetch={true}
                      onClick={() => handleNavClick(href)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                        active
                          ? "bg-primary-soft font-semibold text-primary dark:bg-primary-soft dark:text-white dark:ring-1 dark:ring-primary/35"
                          : "text-muted hover:bg-surface-elevated hover:text-heading dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                      {navigatingHere ? (
                        <Loader2
                          className="ml-auto h-3.5 w-3.5 animate-spin text-primary dark:text-white"
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Appearance
              </p>
              <ThemeToggle variant="segmented" />
            </div>
          </div>
        </Drawer>
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <nav aria-label="Dashboard navigation" className="space-y-5">
        {SIDEBAR_NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1.5">
            <p className="px-2.5 text-[11px] font-medium tracking-[0.02em] text-muted/85">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = isActiveRoute(effectivePath, href);
                const navigatingHere =
                  isPendingSameSource && pendingNav?.href === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={true}
                      onClick={() => handleNavClick(href)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[36px] items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-[13.5px] transition-colors duration-150 ${
                        active
                          ? "bg-primary-soft font-semibold text-primary dark:bg-primary-soft dark:text-white dark:ring-1 dark:ring-primary/35"
                          : "font-medium text-muted hover:bg-surface-elevated/80 hover:text-heading dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? "text-primary dark:text-white"
                            : "text-muted/90"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{label}</span>
                      {navigatingHere ? (
                        <Loader2
                          className="ml-auto h-3.5 w-3.5 animate-spin text-primary dark:text-white"
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border pt-3">
        <Link
          href="/dashboard/settings"
          prefetch={true}
          onClick={() => handleNavClick("/dashboard/settings")}
          className="flex items-center gap-2.5 rounded-[10px] border border-transparent px-2 py-2 transition-colors duration-150 hover:border-border hover:bg-surface-elevated/60 dark:hover:border-white/12 dark:hover:bg-white/[0.05]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-[11px] font-bold text-primary dark:border dark:border-white/15 dark:bg-white/[0.10] dark:text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-tight text-heading">
              {workspaceTitle}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
              {bookingSlug ? `/${bookingSlug}` : "Configure profile"}
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
