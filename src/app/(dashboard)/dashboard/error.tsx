"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard boundary error:", error.digest ?? "unexpected");
  }, [error]);

  return (
    <Card className="mx-auto max-w-lg text-center">
      <CardContent className="p-8">
        <Link href="/dashboard" className="mb-5 inline-flex items-center">
          <ClientFlowLogo variant="horizontal" theme="auto" size="sm" />
        </Link>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-danger">
          Something went wrong
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-heading">
          Unable to load this dashboard view
        </h2>
        <p className="mt-2 text-sm text-muted">
          An unexpected error occurred while loading your workspace data. Please
          try again.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button variant="primary" onClick={() => reset()}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to Overview
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
