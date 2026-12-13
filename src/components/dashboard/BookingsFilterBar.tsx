"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

type BookingsFilterBarProps = {
  filter: string;
  initialQuery: string;
  initialServiceId: string;
  initialRange: string;
  services: Array<{ id: string; title: string }>;
};

export function BookingsFilterBar({
  filter,
  initialQuery,
  initialServiceId,
  initialRange,
  services,
}: BookingsFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(initialQuery);
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [range, setRange] = useState(initialRange);

  function pushFilters(next: {
    q: string;
    serviceId: string;
    range: string;
  }) {
    const qs = new URLSearchParams();
    qs.set("filter", filter);
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.serviceId) qs.set("serviceId", next.serviceId);
    if (next.range && next.range !== "all") qs.set("range", next.range);
    startTransition(() => {
      router.replace(`/dashboard/bookings?${qs.toString()}`);
    });
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === initialQuery) {
      return;
    }
    const timer = window.setTimeout(() => {
      pushFilters({ q: trimmed, serviceId, range });
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const hasFilters = Boolean(query.trim() || serviceId || range !== "all");

  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search clients or appointments"
          placeholder="Search clients, phone, or email..."
          className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-9 py-2 text-sm text-heading placeholder:text-muted/75 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        />
        {isPending ? (
          <Loader2
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary"
            aria-hidden="true"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              pushFilters({ q: "", serviceId, range });
            }}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-heading cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={serviceId}
          onChange={(e) => {
            const nextService = e.target.value;
            setServiceId(nextService);
            pushFilters({ q: query, serviceId: nextService, range });
          }}
          aria-label="Filter by service"
          className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        >
          <option value="">All services</option>
          {services.map((svc) => (
            <option key={svc.id} value={svc.id}>
              {svc.title}
            </option>
          ))}
        </select>

        <select
          value={range}
          onChange={(e) => {
            const nextRange = e.target.value;
            setRange(nextRange);
            pushFilters({ q: query, serviceId, range: nextRange });
          }}
          aria-label="Filter by date range"
          className="min-h-[44px] sm:min-h-[40px] rounded-[8px] border border-border bg-surface px-3 py-2 text-sm text-heading shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="week">Next 7 days</option>
          <option value="month">This month</option>
        </select>

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setServiceId("");
              setRange("all");
              pushFilters({ q: "", serviceId: "", range: "all" });
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
}
