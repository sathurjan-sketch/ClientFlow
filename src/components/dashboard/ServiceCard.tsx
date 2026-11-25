"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  deleteServiceAction,
  toggleServiceStatusAction,
} from "@/actions/service";
import { formatDuration, formatPriceFromCents } from "@/lib/format";

export type ServiceCardItem = {
  id: string;
  title: string;
  description: string | null;
  durationInMinutes: number;
  price: number;
  isActive: boolean;
  _count: {
    bookings: number;
  };
};

type ServiceCardProps = {
  service: ServiceCardItem;
};

export function ServiceCard({ service }: ServiceCardProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isToggling, startToggleTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();

  const isBusy = isToggling || isDeleting;

  function handleToggle() {
    setErrorMessage(null);
    startToggleTransition(async () => {
      const result = await toggleServiceStatusAction(service.id);
      if (!result.success) {
        setErrorMessage(result.message);
      }
    });
  }

  function handleDelete() {
    if (
      !window.confirm(
        `Delete "${service.title}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setErrorMessage(null);
    startDeleteTransition(async () => {
      const result = await deleteServiceAction(service.id);
      if (!result.success) {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <article className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {service.title}
          </h2>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
              service.isActive
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30"
                : "bg-zinc-100 text-zinc-600 ring-1 ring-inset ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
            }`}
          >
            {service.isActive ? "Active" : "Inactive"}
          </span>
        </div>

        {service.description ? (
          <p className="line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
            {service.description}
          </p>
        ) : (
          <p className="text-sm italic text-zinc-400 dark:text-zinc-500">
            No description provided.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span>{formatDuration(service.durationInMinutes)}</span>
          <span aria-hidden="true">&middot;</span>
          <span className="text-zinc-900 dark:text-zinc-100">
            {formatPriceFromCents(service.price)}
          </span>
          <span aria-hidden="true">&middot;</span>
          <span>
            {service._count.bookings}{" "}
            {service._count.bookings === 1 ? "booking" : "bookings"}
          </span>
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        {errorMessage ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/services/${service.id}/edit`}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Edit
          </Link>

          <button
            type="button"
            onClick={handleToggle}
            disabled={isBusy}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {isToggling
              ? "Updating..."
              : service.isActive
                ? "Deactivate"
                : "Activate"}
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={isBusy}
            className="ml-auto inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </article>
  );
}
