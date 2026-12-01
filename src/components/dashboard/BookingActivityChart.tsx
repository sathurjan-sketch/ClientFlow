"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export type DailyBookingPoint = {
  dateStr: string;
  shortLabel: string;
  dayName: string;
  count: number;
};

type BookingActivityChartProps = {
  data: DailyBookingPoint[];
  timezone: string;
  storefrontHref?: string;
};

export function BookingActivityChart({
  data,
  timezone,
  storefrontHref,
}: BookingActivityChartProps) {
  const [range, setRange] = useState<7 | 14>(14);

  const visibleData = range === 7 ? data.slice(-7) : data;
  const totalInWindow = data.reduce((sum, item) => sum + item.count, 0);
  const totalCount = visibleData.reduce((sum, item) => sum + item.count, 0);
  const maxCount = Math.max(1, ...visibleData.map((item) => item.count));

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-foreground dark:border dark:border-white/10 dark:bg-white/[0.08] dark:text-white">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Booking Activity (Last {range} Days)</CardTitle>
              <Badge variant="primary" className="tabular-nums">
                {totalCount} {totalCount === 1 ? "booking" : "bookings"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Daily non-cancelled scheduled volume in {timezone}
            </p>
          </div>
        </div>

        {totalInWindow > 0 ? (
          <div
            role="group"
            aria-label="Chart date range"
            className="inline-flex rounded-[8px] border border-border bg-surface-elevated p-1 dark:border-white/15 dark:bg-white/[0.04]"
          >
            {([7, 14] as const).map((days) => {
              const active = range === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRange(days)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-[6px] px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {days} Days
                </button>
              );
            })}
          </div>
        ) : null}
      </CardHeader>

      <CardContent>
        {totalInWindow === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
            title="No booking activity yet"
            description="No booking activity yet — share your booking link to get started."
            className="border-0 py-5"
            action={
              storefrontHref ? (
                <Link
                  href={storefrontHref}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  Preview Storefront
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div
            className="flex h-44 items-end gap-1.5 sm:gap-2.5"
            role="img"
            aria-label={`Daily bookings bar chart for the last ${range} days totaling ${totalCount} bookings`}
          >
            {visibleData.map((point) => {
              const heightPercent =
                point.count === 0
                  ? 4
                  : Math.max(12, Math.round((point.count / maxCount) * 100));

              return (
                <div
                  key={point.dateStr}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-[11px] font-semibold text-heading tabular-nums dark:text-white">
                    {point.count > 0 ? point.count : ""}
                  </span>

                  <div className="flex h-28 w-full items-end rounded-t-[6px] bg-surface-elevated/60 px-0.5 dark:bg-white/[0.04]">
                    <div
                      title={`${point.dayName} ${point.shortLabel}: ${point.count} booking${point.count === 1 ? "" : "s"}`}
                      className={`w-full rounded-t-[6px] transition-all duration-300 ${
                        point.count > 0
                          ? "bg-primary dark:bg-[#4DB5FF] dark:shadow-[inset_0_2px_0_rgba(255,255,255,0.75)]"
                          : "bg-border/70 dark:bg-white/[0.06]"
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>

                  <div className="text-center leading-tight">
                    <span className="block text-[10px] font-medium text-muted dark:text-slate-300">
                      {point.dayName}
                    </span>
                    <span className="hidden text-[10px] text-muted/80 dark:text-slate-400 sm:block">
                      {point.shortLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
