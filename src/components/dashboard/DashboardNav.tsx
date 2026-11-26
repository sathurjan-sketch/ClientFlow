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
  MoreHorizontal,
  Settings,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Bookings", href: "/dashboard/bookings", icon: CalendarCheck },
  { label: "Clients", href: "/dashboard/clients", icon: Users },
  { label: "Services", href: "/dashboard/services", icon: Briefcase },
  { label: "Availability", href: "/dashboard/schedule", icon: Clock },
  { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

const MOBILE_PRIMARY_ITEMS: readonly NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Bookings", href: "/dashboard/bookings", icon: CalendarCheck },
  { label: "Clients", href: "/dashboard/clients", icon: Users },
];

const MOBILE_MORE_ITEMS: readonly NavItem[] = [
  { label: "Services", href: "/dashboard/services", icon: Briefcase },
  { label: "Availability", href: "/dashboard/schedule", icon: Clock },
  { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

type DashboardNavProps = {
  variant?: "sidebar" | "mobile";
  bookingSlug?: string | null;
};

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardNav({
  variant = "sidebar",
  bookingSlug = null,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  if (variant === "mobile") {
    const isMoreActive = MOBILE_MORE_ITEMS.some((item) =>
      isActiveRoute(pathname, item.href)
    );

    return (
      <>
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md md:hidden print:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <ul className="grid grid-cols-5 items-stretch">
            {MOBILE_PRIMARY_ITEMS.map(({ label, href, icon: Icon }) => {
              const active = isActiveRoute(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? "text-primary"
                        : "text-muted hover:text-heading"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? "text-primary" : ""}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{label}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen((prev) => !prev)}
                aria-expanded={moreOpen}
                aria-controls="mobile-more-drawer"
                className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  moreOpen || isMoreActive
                    ? "text-primary"
                    : "text-muted hover:text-heading"
                }`}
              >
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                <span>More</span>
              </button>
            </li>
          </ul>
        </nav>

        {moreOpen ? (
          <div className="fixed inset-0 z-50 md:hidden print:hidden">
            <button
              type="button"
              aria-label="Close workspace menu"
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-heading/40 backdrop-blur-xs"
            />
            <div
              id="mobile-more-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Workspace menu"
              className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-border bg-surface p-5 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-primary-foreground">
                    CF
                  </span>
                  <span className="text-sm font-semibold text-heading">
                    More Tools
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-surface-elevated hover:text-heading cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Additional workspace sections" className="mt-4 flex-1 space-y-1">
                {MOBILE_MORE_ITEMS.map(({ label, href, icon: Icon }) => {
                  const active = isActiveRoute(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMoreOpen(false)}
                      className={`flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                        active
                          ? "bg-primary-soft font-semibold text-primary"
                          : "text-muted hover:bg-surface-elevated hover:text-heading"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="space-y-4 border-t border-border pt-4">
                {bookingSlug ? (
                  <CopyLinkButton
                    path={`/${bookingSlug}`}
                    label="Copy Booking Link"
                    variant="outline"
                    size="sm"
                    className="w-full"
                  />
                ) : null}
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    Appearance
                  </p>
                  <ThemeToggle variant="compact" />
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <nav aria-label="Dashboard navigation">
        <ul className="space-y-1">
          {SIDEBAR_NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const active = isActiveRoute(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    active
                      ? "bg-primary-soft font-semibold text-primary ring-1 ring-inset ring-primary-border"
                      : "text-muted hover:bg-surface-elevated hover:text-heading"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-3 border-t border-border pt-4">
        {bookingSlug ? (
          <CopyLinkButton
            path={`/${bookingSlug}`}
            label="Copy Booking Link"
            variant="outline"
            size="sm"
            className="w-full"
          />
        ) : null}
        <ThemeToggle variant="compact" />
      </div>
    </div>
  );
}
