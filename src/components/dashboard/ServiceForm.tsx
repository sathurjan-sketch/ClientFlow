"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createServiceAction, updateServiceAction } from "@/actions/service";
import type { ServiceActionState } from "@/lib/validations/service";

export type ServiceInitialData = {
  id: string;
  title: string;
  description: string | null;
  durationInMinutes: number;
  price: number;
  isActive: boolean;
};

type ServiceFormProps = {
  mode: "create" | "edit";
  initialData?: ServiceInitialData;
};

const DURATION_PRESETS = [15, 30, 45, 60] as const;

const INITIAL_STATE: ServiceActionState = {
  success: false,
};

export function ServiceForm({ mode, initialData }: ServiceFormProps) {
  const router = useRouter();

  const action =
    mode === "edit" && initialData
      ? updateServiceAction.bind(null, initialData.id)
      : createServiceAction;

  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);
  const [duration, setDuration] = useState<string>(
    String(initialData?.durationInMinutes ?? 30)
  );

  useEffect(() => {
    if (state.success) {
      router.push("/dashboard/services");
    }
  }, [state.success, router]);

  const defaultPriceDollars = initialData
    ? (initialData.price / 100).toFixed(2)
    : "0";

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && !state.success ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {state.message}
        </div>
      ) : null}

      <div>
        <label
          htmlFor="title"
          className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
        >
          Service Title
        </label>
        <input
          id="title"
          name="title"
          type="text"
          defaultValue={initialData?.title ?? ""}
          required
          minLength={2}
          maxLength={100}
          placeholder="30-Min Discovery Call"
          aria-invalid={Boolean(state.fieldErrors?.title)}
          aria-describedby={
            state.fieldErrors?.title ? "title-error" : undefined
          }
          className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
        />
        {state.fieldErrors?.title ? (
          <p
            id="title-error"
            className="mt-1.5 text-sm text-red-600 dark:text-red-400"
          >
            {state.fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="description"
          className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
        >
          Description{" "}
          <span className="font-normal text-zinc-500 dark:text-zinc-400">
            (optional)
          </span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={initialData?.description ?? ""}
          maxLength={500}
          placeholder="Brief overview of what clients can expect during this session."
          aria-invalid={Boolean(state.fieldErrors?.description)}
          aria-describedby={
            state.fieldErrors?.description ? "description-error" : undefined
          }
          className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
        />
        {state.fieldErrors?.description ? (
          <p
            id="description-error"
            className="mt-1.5 text-sm text-red-600 dark:text-red-400"
          >
            {state.fieldErrors.description}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label
            htmlFor="durationInMinutes"
            className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
          >
            Duration (minutes)
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {DURATION_PRESETS.map((preset) => {
              const selected = Number(duration) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDuration(String(preset))}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
                >
                  {preset}m
                </button>
              );
            })}
          </div>
          <input
            id="durationInMinutes"
            name="durationInMinutes"
            type="number"
            min={5}
            max={480}
            step={1}
            required
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.durationInMinutes)}
            aria-describedby={
              state.fieldErrors?.durationInMinutes
                ? "duration-error"
                : undefined
            }
            className="mt-2 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
          />
          {state.fieldErrors?.durationInMinutes ? (
            <p
              id="duration-error"
              className="mt-1.5 text-sm text-red-600 dark:text-red-400"
            >
              {state.fieldErrors.durationInMinutes}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="priceInDollars"
            className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
          >
            Price (USD)
          </label>
          <div className="mt-1.5 flex rounded-lg border border-zinc-300 bg-white shadow-xs focus-within:border-zinc-900 focus-within:ring-1 focus-within:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-zinc-300 dark:focus-within:ring-zinc-300">
            <span className="inline-flex select-none items-center rounded-l-lg border-r border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-400">
              $
            </span>
            <input
              id="priceInDollars"
              name="priceInDollars"
              type="number"
              step="0.01"
              min="0"
              max="100000"
              required
              defaultValue={defaultPriceDollars}
              aria-invalid={Boolean(state.fieldErrors?.priceInDollars)}
              aria-describedby={
                state.fieldErrors?.priceInDollars
                  ? "price-error price-hint"
                  : "price-hint"
              }
              className="block w-full rounded-r-lg bg-transparent px-3 py-2 text-sm text-zinc-900 focus:outline-none dark:text-zinc-100"
            />
          </div>
          <p
            id="price-hint"
            className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400"
          >
            Enter 0 for a free service.
          </p>
          {state.fieldErrors?.priceInDollars ? (
            <p
              id="price-error"
              className="mt-1.5 text-sm text-red-600 dark:text-red-400"
            >
              {state.fieldErrors.priceInDollars}
            </p>
          ) : null}
        </div>
      </div>

      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <input type="hidden" name="isActive" value="false" />
        <label className="flex cursor-pointer items-start gap-3">
          <input
            id="isActive"
            name="isActive"
            type="checkbox"
            value="true"
            defaultChecked={initialData?.isActive ?? true}
            className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <div>
            <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Active and available for booking
            </span>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              Inactive services are hidden from your public booking page.
            </span>
          </div>
        </label>
        {state.fieldErrors?.isActive ? (
          <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">
            {state.fieldErrors.isActive}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-end dark:border-zinc-800">
        <Link
          href="/dashboard/services"
          className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isPending
            ? mode === "edit"
              ? "Saving..."
              : "Creating..."
            : mode === "edit"
              ? "Save Changes"
              : "Create Service"}
        </button>
      </div>
    </form>
  );
}
