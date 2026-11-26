import Link from "next/link";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function DashboardClientsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-heading">
              Clients
            </h1>
            <Badge variant="teal">Coming in Phase 3</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Client directory, contact history, and private session notes.
          </p>
        </div>
      </div>

      <EmptyState
        icon={<Users className="h-6 w-6" aria-hidden="true" />}
        title="Client CRM Directory — Coming in Phase 3"
        description="Client profiles, past booking history, total spend, and follow-up reminders will live here once client CRM workflows arrive."
        action={
          <Link
            href="/dashboard/bookings"
            className={buttonVariants({ variant: "primary" })}
          >
            Manage Upcoming Bookings
          </Link>
        }
      />
    </div>
  );
}
