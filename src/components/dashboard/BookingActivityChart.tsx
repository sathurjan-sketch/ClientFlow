"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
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

const RANGE_OPTIONS = [7, 14, 30] as const;

export function BookingActivityChart({
  data,
  timezone,
  storefrontHref,
}: BookingActivityChartProps) {
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const visibleData = data.slice(-range);
  const totalInWindow = data.reduce((sum, item) => sum + item.count, 0);
  const totalCount = visibleData.reduce((sum, item) => sum + item.count, 0);
  const averagePerDay = (totalCount / range).toFixed(1);
  const maxCount = Math.max(1, ...visibleData.map((item) => item.count));

  const hoveredPoint =
    visibleData.find((item) => item.dateStr === hoveredDate) ?? null;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <CardTitle>Booking Analytics</CardTitle>
            <span className="text-[12px] text-muted">
              ({timezone})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
            <span>
              Total bookings:{" "}
              <strong className="font-semibold text-heading tabular-nums">
                {totalCount}
              </strong>
            </span>
            <span>
              Average / day:{" "}
              <strong className="font-semibold text-heading tabular-nums">
                {averagePerDay}
              </strong>
            </span>
            {hoveredPoint ? (
              <span className="font-medium text-primary tabular-nums">
                {hoveredPoint.dayName} {hoveredPoint.shortLabel}:{" "}
                {hoveredPoint.count}{" "}
                {hoveredPoint.count === 1 ? "booking" : "bookings"}
              </span>
            ) : null}
          </div>
        </div>

        <div
          role="group"
          aria-label="Chart date range"
          className="inline-flex w-fit rounded-[8px] border border-border bg-surface-elevated p-1 dark:border-white/15 dark:bg-white/[0.04]"
        >
          {RANGE_OPTIONS.map((days) => {
            const active = range === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                aria-pressed={active}
                className={`min-h-[32px] rounded-[6px] px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground shadow-[var(--shadow-card)]"
                    : "text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {days} days
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent>
        {totalInWindow === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
            title="No booking activity yet"
            description="Daily non-cancelled booking trends will chart here as clients book appointments."
            className="border-0 py-6 shadow-none"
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
            className={`relative flex h-48 items-end pt-7 ${
              range === 30 ? "gap-1" : "gap-1.5 sm:gap-2"
            }`}
            role="img"
            aria-label={`Daily bookings bar chart for the last ${range} days totaling ${totalCount} bookings`}
          >
            {visibleData.map((point, idx) => {
              const heightPercent =
                point.count === 0
                  ? 4
                  : Math.max(12, Math.round((point.count / maxCount) * 100));
              const showAxisLabel =
                range === 7 ||
                (range === 14 && (idx % 2 === 0 || idx === visibleData.length - 1)) ||
                (range === 30 &&
                  (idx === 0 ||
                    idx === visibleData.length - 1 ||
                    idx % 5 === 0));

              return (
                <div
                  key={point.dateStr}
                  onMouseEnter={() => setHoveredDate(point.dateStr)}
                  onMouseLeave={() => setHoveredDate(null)}
                  className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute -top-1 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-[6px] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-heading shadow-[var(--shadow-popover)] tabular-nums group-hover:block"
                  >
                    {point.dayName} {point.shortLabel} &middot;{" "}
                    <span className="font-semibold text-primary">
                      {point.count}
                    </span>
                  </div>

                  {range !== 30 ? (
                    <span className="text-[11px] font-semibold text-heading tabular-nums dark:text-white">
                      {point.count > 0 ? point.count : ""}
                    </span>
                  ) : null}

                  <div className="flex h-28 w-full items-end rounded-t-[6px] bg-surface-elevated/60 px-0.5 dark:bg-white/[0.04]">
                    <div
                      title={`${point.dayName} ${point.shortLabel}: ${point.count} booking${point.count === 1 ? "" : "s"}`}
                      className={`w-full rounded-t-[5px] transition-all duration-200 ${
                        point.count > 0
                          ? "bg-[#4F46E5] group-hover:bg-[#4338CA] dark:bg-[#6366F1] dark:group-hover:bg-[#818CF8]"
                          : "bg-border/70 dark:bg-white/[0.06]"
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>

                  <div className="h-7 text-center leading-tight">
                    {showAxisLabel ? (
                      <>
                        <span className="block text-[10px] font-medium text-muted dark:text-slate-300">
                          {range === 30 ? point.shortLabel : point.dayName}
                        </span>
                        {range !== 30 ? (
                          <span className="hidden text-[10px] text-muted/80 tabular-nums dark:text-slate-400 sm:block">
                            {point.shortLabel}
                          </span>
                        ) : null}
                      </>
                    ) : null}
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
