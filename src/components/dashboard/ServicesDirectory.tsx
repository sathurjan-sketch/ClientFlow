"use client";

import { useEffect, useMemo, useState } from "react";
import { Briefcase, Search } from "lucide-react";
import { NewServiceButton } from "@/components/dashboard/NewServiceButton";
import {
  ServiceCard,
  type ServiceCardItem,
} from "@/components/dashboard/ServiceCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";

type StatusFilter = "all" | "active" | "inactive";

export function ServicesDirectory({
  services,
  providerSlug,
}: {
  services: ServiceCardItem[];
  providerSlug: string | null;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const activeCount = useMemo(
    () => services.filter((s) => s.isActive).length,
    [services]
  );
  const inactiveCount = services.length - activeCount;

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return services.filter((service) => {
      if (statusFilter === "active" && !service.isActive) return false;
      if (statusFilter === "inactive" && service.isActive) return false;
      if (!q) return true;
      const haystack = [service.title, service.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [services, debouncedSearch, statusFilter]);

  if (services.length === 0) {
    return (
      <EmptyState
        icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
        title="No services yet"
        description="Create your first bookable service with duration, pricing, and location details."
        action={<NewServiceButton label="Create First Service" />}
      />
    );
  }

  const tabs = [
    { key: "all", label: "All", count: services.length },
    { key: "active", label: "Active", count: activeCount },
    { key: "inactive", label: "Inactive", count: inactiveCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search services"
            placeholder="Search services..."
            className="min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 py-2 text-sm text-heading placeholder:text-muted/80 shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <Tabs
          items={tabs}
          activeKey={statusFilter}
          onChange={(key) => setStatusFilter(key as StatusFilter)}
          variant="pill"
          ariaLabel="Filter services by status"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
          title="No matching services"
          description="Clear the search filter or switch status tabs."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setStatusFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              providerSlug={providerSlug}
            />
          ))}
        </div>
      )}
    </div>
  );
}
