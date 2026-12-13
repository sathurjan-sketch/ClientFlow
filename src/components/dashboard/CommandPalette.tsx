"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Briefcase,
  CalendarCheck,
  CalendarDays,
  Check,
  Clock,
  Copy,
  CreditCard,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  NewBookingModal,
  type ManualBookingServiceOption,
} from "@/components/dashboard/NewBookingModal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

export type CommandPaletteBookingItem = {
  id: string;
  clientName: string;
  serviceTitle: string;
  dateLabel: string;
  timeLabel: string;
  status: string;
  priceLabel: string;
};

export type CommandPaletteClientItem = {
  contactKey: string;
  displayName: string;
  secondaryLabel: string;
  totalBookings: number;
};

type CommandPaletteProps = {
  bookingSlug: string | null;
  providerId: string | null;
  providerTimezone: string;
  todayDateStr: string;
  services: ManualBookingServiceOption[];
  enabledDaysOfWeek: number[];
  recentBookings: CommandPaletteBookingItem[];
  recentClients: CommandPaletteClientItem[];
};

type CommandIntent =
  | { type: "route"; href: string }
  | { type: "new-booking" }
  | { type: "copy-link" }
  | { type: "toggle-theme" };

type CommandEntry = {
  id: string;
  group: "Actions" | "Pages" | "Recent Bookings" | "Clients";
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeVariant?: BadgeVariant;
  shortcut?: string;
  keywords: string;
  Icon: LucideIcon;
  intent: CommandIntent;
};

const PAGE_LINKS: ReadonlyArray<{
  id: string;
  title: string;
  subtitle: string;
  href: string;
  keywords: string;
  Icon: LucideIcon;
}> = [
  {
    id: "page-overview",
    title: "Overview",
    subtitle: "Workspace KPIs, today's schedule & booking kit",
    href: "/dashboard",
    keywords: "home dashboard overview kpi metrics",
    Icon: LayoutDashboard,
  },
  {
    id: "page-calendar",
    title: "Calendar",
    subtitle: "Day, week, month & agenda view",
    href: "/dashboard/calendar",
    keywords: "calendar schedule timeline agenda week day month",
    Icon: CalendarDays,
  },
  {
    id: "page-bookings",
    title: "Bookings",
    subtitle: "Manage client appointments & statuses",
    href: "/dashboard/bookings",
    keywords: "bookings appointments sessions reservations",
    Icon: CalendarCheck,
  },
  {
    id: "page-clients",
    title: "Clients",
    subtitle: "Client CRM directory, notes & PDPA controls",
    href: "/dashboard/clients",
    keywords: "clients crm customers contacts notes pdpa",
    Icon: Users,
  },
  {
    id: "page-services",
    title: "Services",
    subtitle: "Catalog, duration, deposits & pricing",
    href: "/dashboard/services",
    keywords: "services offerings pricing catalog packages",
    Icon: Briefcase,
  },
  {
    id: "page-availability",
    title: "Availability",
    subtitle: "Weekly hours, breaks & Sri Lankan holidays",
    href: "/dashboard/schedule",
    keywords: "availability hours schedule breaks poya holidays",
    Icon: Clock,
  },
  {
    id: "page-payments",
    title: "Payments",
    subtitle: "Payment ledger, deposits, pending & refunds",
    href: "/dashboard/payments",
    keywords: "payments ledger revenue cash bank deposit refund",
    Icon: CreditCard,
  },
  {
    id: "page-settings",
    title: "Settings",
    subtitle: "Workspace profile, currency, theme & backups",
    href: "/dashboard/settings",
    keywords: "settings profile slug timezone currency backup",
    Icon: Settings,
  },
];

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  CONFIRMED: "success",
  PENDING: "warning",
  COMPLETED: "default",
  CANCELLED: "danger",
  NO_SHOW: "outline",
};

const GROUP_ORDER: ReadonlyArray<CommandEntry["group"]> = [
  "Actions",
  "Pages",
  "Recent Bookings",
  "Clients",
];

const emptySubscribe = () => () => {};

export function CommandPalette({
  bookingSlug,
  providerId,
  providerTimezone,
  todayDateStr,
  services,
  enabledDaysOfWeek,
  recentBookings,
  recentClients,
}: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const isMac = useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => false
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [newBookingOpen, setNewBookingOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const openPalette = useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    if (!copiedNotice) return;
    const timer = setTimeout(() => {
      setCopiedNotice(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, [copiedNotice]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (open) {
          closePalette();
        } else {
          openPalette();
        }
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, openPalette, closePalette]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const handleCopyBookingLink = useCallback(async () => {
    if (!bookingSlug) {
      closePalette();
      router.push("/dashboard/settings");
      return;
    }

    const fullUrl = `${window.location.origin}/${bookingSlug}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedNotice(true);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
    closePalette();
  }, [bookingSlug, closePalette, router]);

  const handleStartNewBooking = useCallback(() => {
    closePalette();
    if (providerId && services.length > 0) {
      setNewBookingOpen(true);
      return;
    }
    router.push("/dashboard/services/new");
  }, [closePalette, providerId, services.length, router]);

  const handleToggleTheme = useCallback(() => {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    closePalette();
  }, [resolvedTheme, setTheme, closePalette]);

  const allEntries = useMemo<CommandEntry[]>(() => {
    const isDark = resolvedTheme === "dark";

    const actionEntries: CommandEntry[] = [
      {
        id: "action-new-booking",
        group: "Actions",
        title: "New Booking",
        subtitle:
          services.length > 0
            ? "Create a manual, phone, WhatsApp, or walk-in booking"
            : "Add your first service to start taking bookings",
        keywords: "new booking create appointment walk-in whatsapp manual",
        Icon: Plus,
        intent: { type: "new-booking" },
      },
      {
        id: "action-copy-link",
        group: "Actions",
        title: "Copy Booking Link",
        subtitle: bookingSlug
          ? `Copy storefront URL /${bookingSlug}`
          : "Configure your public booking slug in Settings",
        keywords: "copy booking link share storefront url slug",
        Icon: Copy,
        intent: { type: "copy-link" },
      },
      {
        id: "action-toggle-theme",
        group: "Actions",
        title: "Toggle Theme",
        subtitle: isDark
          ? "Switch appearance to Crisp Light"
          : "Switch appearance to Obsidian Dark",
        keywords: "toggle theme dark light mode appearance",
        Icon: isDark ? Sun : Moon,
        intent: { type: "toggle-theme" },
      },
    ];

    const pageEntries: CommandEntry[] = PAGE_LINKS.map((page) => ({
      id: page.id,
      group: "Pages",
      title: page.title,
      subtitle: page.subtitle,
      keywords: `${page.title} ${page.subtitle} ${page.keywords}`,
      Icon: page.Icon,
      intent: { type: "route", href: page.href },
    }));

    const bookingEntries: CommandEntry[] = recentBookings.map((booking) => ({
      id: `booking-${booking.id}`,
      group: "Recent Bookings",
      title: booking.clientName,
      subtitle: `${booking.serviceTitle} · ${booking.dateLabel} · ${booking.timeLabel} · ${booking.priceLabel}`,
      badgeText:
        booking.status === "NO_SHOW"
          ? "No-show"
          : booking.status.charAt(0) + booking.status.slice(1).toLowerCase(),
      badgeVariant: STATUS_BADGE_VARIANT[booking.status] ?? "default",
      keywords: `${booking.clientName} ${booking.serviceTitle} ${booking.dateLabel} ${booking.status}`,
      Icon: CalendarCheck,
      intent: {
        type: "route",
        href: `/dashboard/bookings?filter=all&q=${encodeURIComponent(booking.clientName)}`,
      },
    }));

    const clientEntries: CommandEntry[] = recentClients.map((client) => ({
      id: `client-${client.contactKey}`,
      group: "Clients",
      title: client.displayName,
      subtitle: client.secondaryLabel,
      badgeText: `${client.totalBookings} ${
        client.totalBookings === 1 ? "visit" : "visits"
      }`,
      badgeVariant: "outline",
      keywords: `${client.displayName} ${client.secondaryLabel}`,
      Icon: User,
      intent: {
        type: "route",
        href: `/dashboard/clients?q=${encodeURIComponent(client.displayName)}`,
      },
    }));

    return [
      ...actionEntries,
      ...pageEntries,
      ...bookingEntries,
      ...clientEntries,
    ];
  }, [
    bookingSlug,
    recentBookings,
    recentClients,
    resolvedTheme,
    services.length,
  ]);

  function executeEntry(entry: CommandEntry) {
    switch (entry.intent.type) {
      case "new-booking":
        handleStartNewBooking();
        break;
      case "copy-link":
        void handleCopyBookingLink();
        break;
      case "toggle-theme":
        handleToggleTheme();
        break;
      case "route":
        closePalette();
        router.push(entry.intent.href);
        break;
    }
  }

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const actions = allEntries.filter((e) => e.group === "Actions");
      const pages = allEntries.filter((e) => e.group === "Pages");
      const bookings = allEntries
        .filter((e) => e.group === "Recent Bookings")
        .slice(0, 5);
      const clients = allEntries
        .filter((e) => e.group === "Clients")
        .slice(0, 4);
      return [...actions, ...pages, ...bookings, ...clients];
    }

    return allEntries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        (entry.subtitle?.toLowerCase().includes(q) ?? false) ||
        entry.keywords.toLowerCase().includes(q)
    );
  }, [allEntries, query]);

  const safeActiveIndex =
    filteredEntries.length === 0
      ? 0
      : Math.min(activeIndex, filteredEntries.length - 1);

  const groupedEntries = useMemo(() => {
    const indexMap = new Map<string, number>();
    filteredEntries.forEach((entry, idx) => {
      indexMap.set(entry.id, idx);
    });

    return GROUP_ORDER.map((group) => ({
      group,
      items: filteredEntries
        .filter((item) => item.group === group)
        .map((item) => ({
          entry: item,
          flatIndex: indexMap.get(item.id) ?? 0,
        })),
    })).filter((section) => section.items.length > 0);
  }, [filteredEntries]);

  useEffect(() => {
    if (!open || filteredEntries.length === 0) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-command-index="${safeActiveIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [open, safeActiveIndex, filteredEntries.length]);

  function handlePaletteKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
      return;
    }

    if (filteredEntries.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredEntries.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + filteredEntries.length) % filteredEntries.length
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const target = filteredEntries[safeActiveIndex];
      if (target) {
        executeEntry(target);
      }
    }
  }

  const shortcutHint = isMac ? "⌘K" : "Ctrl K";
  const activeEntry = filteredEntries[safeActiveIndex];

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Open command palette"
        aria-keyshortcuts="Control+K Meta+K"
        className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-border bg-surface px-2.5 text-[13px] text-muted shadow-[var(--shadow-card)] transition-colors duration-150 hover:bg-surface-elevated hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.10] dark:hover:text-white sm:w-52 md:w-60 cursor-pointer"
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span className="hidden truncate text-left sm:inline flex-1">
          {copiedNotice ? "Booking link copied" : "Search or jump..."}
        </span>
        {copiedNotice ? (
          <Check
            className="hidden h-3.5 w-3.5 shrink-0 text-success sm:inline"
            aria-hidden="true"
          />
        ) : (
          <kbd className="hidden shrink-0 rounded-[5px] border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted dark:border-white/15 dark:bg-white/[0.08] sm:inline">
            {shortcutHint}
          </kbd>
        )}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[14vh]"
          onKeyDown={handlePaletteKeyDown}
        >
          <button
            type="button"
            aria-label="Close command palette"
            onClick={closePalette}
            className="fixed inset-0 bg-[#172554]/40 backdrop-blur-[2px] dark:bg-black/65"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-[12px] border border-border bg-surface shadow-[var(--shadow-popover)] dark:border-white/15"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
              <Search
                className="h-4 w-4 shrink-0 text-muted"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-controls="command-palette-list"
                aria-activedescendant={
                  activeEntry ? `cmd-opt-${activeEntry.id}` : undefined
                }
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Jump to page, action, client, or booking..."
                className="h-8 w-full bg-transparent text-sm text-heading placeholder:text-muted/75 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-muted transition-colors duration-150 hover:bg-surface-elevated hover:text-heading cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="shrink-0 rounded-[5px] border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">
                  ESC
                </kbd>
              )}
            </div>

            <div
              id="command-palette-list"
              ref={listRef}
              role="listbox"
              aria-label="Command palette results"
              className="max-h-[380px] overflow-y-auto p-2"
            >
              {groupedEntries.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-medium text-heading">
                    No results found
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Try searching for a page, action, booking client, or service.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {groupedEntries.map(({ group, items }) => (
                    <div key={group}>
                      <p className="px-2.5 pb-1 text-[11px] font-medium tracking-[0.02em] text-muted">
                        {group}
                      </p>
                      <div className="space-y-0.5">
                        {items.map(({ entry, flatIndex }) => {
                          const Icon = entry.Icon;
                          const isSelected = flatIndex === safeActiveIndex;
                          return (
                            <button
                              key={entry.id}
                              id={`cmd-opt-${entry.id}`}
                              data-command-index={flatIndex}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onMouseEnter={() => setActiveIndex(flatIndex)}
                              onClick={() => executeEntry(entry)}
                              className={`flex w-full items-center justify-between gap-3 rounded-[8px] px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer ${
                                isSelected
                                  ? "bg-primary-soft text-primary dark:bg-primary-soft dark:text-white"
                                  : "text-heading hover:bg-surface-elevated/70 dark:hover:bg-white/[0.06]"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${
                                    isSelected
                                      ? "text-primary dark:text-[#818CF8]"
                                      : "text-muted"
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-[13.5px] font-medium">
                                    {entry.title}
                                  </p>
                                  {entry.subtitle ? (
                                    <p className="truncate text-[12px] text-muted tabular-nums">
                                      {entry.subtitle}
                                    </p>
                                  ) : null}
                                </div>
                              </div>

                              {entry.badgeText ? (
                                <Badge
                                  variant={entry.badgeVariant ?? "default"}
                                  className="shrink-0 tabular-nums"
                                >
                                  {entry.badgeText}
                                </Badge>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface-elevated/40 px-3.5 py-2 text-[11px] text-muted">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                    ↑↓
                  </kbd>
                  <span>Navigate</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                    ↵
                  </kbd>
                  <span>Select</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                    Esc
                  </kbd>
                  <span>Close</span>
                </span>
              </div>
              <span className="hidden font-mono text-[10px] sm:inline">
                {filteredEntries.length} items
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {providerId && services.length > 0 ? (
        <NewBookingModal
          providerId={providerId}
          providerTimezone={providerTimezone}
          services={services}
          enabledDaysOfWeek={enabledDaysOfWeek}
          defaultDate={todayDateStr}
          open={newBookingOpen}
          onOpenChange={setNewBookingOpen}
          hideTrigger
        />
      ) : null}
    </>
  );
}
