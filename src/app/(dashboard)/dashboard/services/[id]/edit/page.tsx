import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ServiceForm } from "@/components/dashboard/ServiceForm";

async function EditServiceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireCurrentUser();

  const service = await prisma.service.findFirst({
    where: {
      id,
      userId: user.id,
    },
    select: {
      id: true,
      title: true,
      description: true,
      durationInMinutes: true,
      price: true,
      isActive: true,
    },
  });

  if (!service) {
    notFound();
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <ServiceForm mode="edit" initialData={service} />
    </div>
  );
}

function EditServiceSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="space-y-5">
        <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-24 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export default function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
          Edit Service
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Update service details, pricing, or booking availability.
        </p>
      </div>

      <Suspense fallback={<EditServiceSkeleton />}>
        <EditServiceContent params={params} />
      </Suspense>
    </div>
  );
}
