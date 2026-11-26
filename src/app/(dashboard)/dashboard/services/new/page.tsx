import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ServiceForm } from "@/components/dashboard/ServiceForm";

export default function NewServicePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/services"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Services</span>
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-heading">
          New Service
        </h1>
        <p className="mt-1 text-sm text-muted">
          Define duration, pricing, and visibility for this bookable offering.
        </p>
      </div>

      <ServiceForm mode="create" />
    </div>
  );
}
