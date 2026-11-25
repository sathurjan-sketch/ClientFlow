import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function PublicProviderContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!SLUG_REGEX.test(slug)) {
    notFound();
  }

  const provider = await prisma.user.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      services: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          durationInMinutes: true,
          price: true,
        },
      },
    },
  });

  if (!provider || !provider.slug) {
    notFound();
  }

  const displayName = provider.name || provider.slug;

  return (
    <div className="space-y-8">
      <header className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              ClientFlow Booking
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
              {displayName}
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Select a service below to view available times and book your
              appointment.
            </p>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            Timezone: {provider.timezone}
          </span>
        </div>
      </header>

      {provider.services.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            No services available right now
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {displayName} hasn&apos;t published any active services yet. Please
            check back later.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {provider.services.map((service) => (
            <Link
              key={service.id}
              href={`/${provider.slug}/${service.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition-all hover:border-zinc-400 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-zinc-900 group-hover:underline dark:text-zinc-100">
                    {service.title}
                  </h2>
                  <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                    {formatPriceFromCents(service.price)}
                  </span>
                </div>

                {service.description ? (
                  <p className="line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">
                    {service.description}
                  </p>
                ) : null}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                <span>{formatDuration(service.durationInMinutes)}</span>
                <span className="text-zinc-900 transition-transform group-hover:translate-x-0.5 dark:text-zinc-100">
                  Book now &rarr;
                </span>
              </div>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

function PublicProviderSkeleton() {
  return (
    <div className="animate-pulse space-y-8">
      <div className="h-36 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-44 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-44 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
    </div>
  );
}

export default function PublicProviderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10 sm:px-6 lg:py-14 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<PublicProviderSkeleton />}>
          <PublicProviderContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
