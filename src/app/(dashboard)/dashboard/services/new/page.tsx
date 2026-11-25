import Link from "next/link";
import { ServiceForm } from "@/components/dashboard/ServiceForm";

export default function NewServicePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/services"
          className="text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          &larr; Back to Services
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          New Service
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Define duration, pricing, and availability status for this offering.
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <ServiceForm mode="create" />
      </div>
    </div>
  );
}
