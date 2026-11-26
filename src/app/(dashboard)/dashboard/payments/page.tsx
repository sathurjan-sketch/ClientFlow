import Link from "next/link";
import { CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function DashboardPaymentsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-heading">
              Payments
            </h1>
            <Badge variant="teal">Coming in Phase 4</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Track paid sessions, bank transfer confirmations, and payment status.
          </p>
        </div>
      </div>

      <EmptyState
        icon={<CreditCard className="h-6 w-6" aria-hidden="true" />}
        title="Payment Tracking & Receipts — Coming in Phase 4"
        description="Automated payment recording, local gateway support, and client payment verification will be introduced in Phase 4."
        action={
          <Link
            href="/dashboard/services"
            className={buttonVariants({ variant: "primary" })}
          >
            Manage Service Pricing
          </Link>
        }
      />
    </div>
  );
}
