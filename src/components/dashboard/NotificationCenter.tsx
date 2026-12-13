"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export type NotificationActivityItem = {
  id: string;
  kind: "BOOKING" | "CANCELLATION" | "PAYMENT";
  title: string;
  description: string;
  timeLabel: string;
  timestampMs: number;
  href: string;
  badgeText?: string;
};

type NotificationCenterProps = {
  userId: string;
  items: NotificationActivityItem[];
};

const STORE_EVENT = "clientflow:notif-state-changed";

type ReadState = {
  lastSeenMs: number;
  readIds: string[];
};

function subscribeNotificationStore(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function parseReadState(raw: string | null): ReadState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ReadState>;
    return {
      lastSeenMs:
        typeof parsed.lastSeenMs === "number" ? parsed.lastSeenMs : 0,
      readIds: Array.isArray(parsed.readIds)
        ? parsed.readIds.filter((v): v is string => typeof v === "string")
        : [],
    };
  } catch {
    return null;
  }
}

export function NotificationCenter({
  userId,
  items,
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const storageKey = `clientflow:notif-read:${userId}`;

  const rawReadState = useSyncExternalStore(
    subscribeNotificationStore,
    () => {
      if (typeof window === "undefined") return null;
      return window.localStorage.getItem(storageKey);
    },
    () => "__SSR__"
  );

  const isHydrated = rawReadState !== "__SSR__";
  const readState = useMemo(() => {
    if (!isHydrated) return null;
    return parseReadState(rawReadState);
  }, [isHydrated, rawReadState]);

  const readIdSet = useMemo(
    () => new Set(readState?.readIds ?? []),
    [readState]
  );
  const lastSeenMs = readState?.lastSeenMs ?? 0;

  const unreadIds = useMemo(() => {
    if (!isHydrated) return new Set<string>();
    return new Set(
      items
        .filter(
          (item) => item.timestampMs > lastSeenMs && !readIdSet.has(item.id)
        )
        .map((item) => item.id)
    );
  }, [isHydrated, items, lastSeenMs, readIdSet]);

  const unreadCount = unreadIds.size;

  const persistState = useCallback(
    (next: ReadState) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
        window.dispatchEvent(new Event(STORE_EVENT));
      } catch {
        // Ignore storage errors in private contexts.
      }
    },
    [storageKey]
  );

  const handleMarkAllRead = useCallback(() => {
    const maxTs = items.reduce(
      (max, item) => (item.timestampMs > max ? item.timestampMs : max),
      lastSeenMs
    );
    persistState({
      lastSeenMs: maxTs,
      readIds: [],
    });
  }, [items, lastSeenMs, persistState]);

  const handleMarkItemRead = useCallback(
    (itemId: string) => {
      const nextReadIds = Array.from(new Set([...readIdSet, itemId])).slice(-50);
      persistState({
        lastSeenMs,
        readIds: nextReadIds,
      });
      setOpen(false);
    },
    [lastSeenMs, persistState, readIdSet]
  );

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        title="Recent activity"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-muted shadow-[var(--shadow-card)] transition-colors duration-150 hover:bg-surface-elevated hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.10] dark:hover:text-white cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-surface dark:bg-[#4DB5FF]"
          />
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notification center"
          className="absolute right-0 z-50 mt-2 w-[330px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[12px] border border-border bg-surface shadow-[var(--shadow-popover)] dark:border-white/15 sm:w-[376px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-semibold text-heading">
                Activity
              </p>
              {unreadCount > 0 ? (
                <Badge variant="primary" className="tabular-nums">
                  {unreadCount} new
                </Badge>
              ) : null}
            </div>

            {items.length > 0 && unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[12px] font-medium text-primary transition-colors duration-150 hover:bg-primary-soft dark:text-[#4DB5FF] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            ) : null}
          </div>

          {items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Bell
                className="mx-auto mb-2 h-5 w-5 text-muted/70"
                aria-hidden="true"
              />
              <p className="text-[13px] font-medium text-heading">
                All caught up
              </p>
              <p className="mt-1 text-[12px] text-muted">
                New bookings, cancellations, and payment updates will appear
                here.
              </p>
            </div>
          ) : (
            <ul className="max-h-[360px] divide-y divide-border overflow-y-auto">
              {items.map((item) => {
                const isUnread = unreadIds.has(item.id);
                const Icon =
                  item.kind === "CANCELLATION"
                    ? XCircle
                    : item.kind === "PAYMENT"
                      ? CreditCard
                      : CalendarCheck;
                const iconColor =
                  item.kind === "CANCELLATION"
                    ? "text-danger"
                    : item.kind === "PAYMENT"
                      ? "text-success"
                      : "text-primary dark:text-[#4DB5FF]";

                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => handleMarkItemRead(item.id)}
                      className={`flex items-start gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-hover ${
                        isUnread ? "bg-primary-soft/25 dark:bg-white/[0.03]" : ""
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`}
                        aria-hidden="true"
                      />

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-heading">
                            <span className="truncate">{item.title}</span>
                            {isUnread ? (
                              <span
                                aria-label="Unread"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary dark:bg-[#4DB5FF]"
                              />
                            ) : null}
                          </p>
                          <span className="shrink-0 text-[11px] text-muted tabular-nums">
                            {item.timeLabel}
                          </span>
                        </div>

                        <p className="line-clamp-2 text-[12px] leading-snug text-muted">
                          {item.description}
                        </p>

                        {item.badgeText ? (
                          <p className="pt-0.5 text-[11px] font-semibold text-heading tabular-nums">
                            {item.badgeText}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-border bg-surface-elevated/40 px-4 py-2.5 text-[12px] font-medium">
            <Link
              href="/dashboard/bookings"
              onClick={() => setOpen(false)}
              className="text-muted transition-colors duration-150 hover:text-heading"
            >
              All bookings
            </Link>
            <Link
              href="/dashboard/payments"
              onClick={() => setOpen(false)}
              className="text-primary transition-colors duration-150 hover:underline dark:text-[#4DB5FF]"
            >
              Payment ledger
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
