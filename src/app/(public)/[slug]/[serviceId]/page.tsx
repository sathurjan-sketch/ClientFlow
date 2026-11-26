import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingScheduler } from "@/components/public/BookingScheduler";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function ServiceBookingContent({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  const { slug, serviceId } = await params;

  if (!SLUG_REGEX.test(slug) || !serviceId.trim()) {
    notFound();
  }

  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      isActive: true,
      user: { slug },
    },
    select: {
      id: true,
      title: true,
      description: true,
      durationInMinutes: true,
      price: true,
      user: {
        select: {
          id: true,
          name: true,
          slug: true,
          timezone: true,
          availabilities: {
            select: { dayOfWeek: true },
          },
        },
      },
    },
  });

  if (!service || !service.user.slug) {
    notFound();
  }

  const providerName = service.user.name || service.user.slug;
  const enabledDaysOfWeek = service.user.availabilities.map(
    (item) => item.dayOfWeek
  );

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/${service.user.slug}`}
          className="text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          &larr; Back to {providerName}
        </Link>

        <section className="mt-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {providerName}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {service.title}
              </h1>
              {service.description ? (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  {service.description}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                {formatDuration(service.durationInMinutes)}
              </span>
              <span className="rounded-full bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-zinc-900">
                {formatPriceFromCents(service.price)}
              </span>
            </div>
          </div>
        </section>
      </div>

      <BookingScheduler
        providerId={service.user.id}
        providerName={providerName}
        providerTimezone={service.user.timezone}
        service={{
          id: service.id,
          title: service.title,
          durationInMinutes: service.durationInMinutes,
          price: service.price,
        }}
        enabledDaysOfWeek={enabledDaysOfWeek}
      />
    </div>
  );
}

function ServiceBookingSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-32 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-64 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-44 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  );
}

export default function ServiceBookingPage({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10 sm:px-6 lg:py-12 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<ServiceBookingSkeleton />}>
          <ServiceBookingContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
