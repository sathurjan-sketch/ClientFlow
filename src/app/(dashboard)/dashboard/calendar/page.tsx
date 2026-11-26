import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function DashboardCalendarPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-heading">
              Calendar
            </h1>
            <Badge variant="teal">Coming in Phase 3</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Visual day, week, and month appointment scheduling view.
          </p>
        </div>
      </div>

      <EmptyState
        icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
        title="Interactive Calendar — Coming in Phase 3"
        description="Soon you will be able to inspect daily timelines, drag-and-view schedule blocks, and manage appointments directly from a calendar grid."
        action={
          <Link
            href="/dashboard/bookings"
            className={buttonVariants({ variant: "primary" })}
          >
            View Bookings List
          </Link>
        }
      />
    </div>
  );
}
