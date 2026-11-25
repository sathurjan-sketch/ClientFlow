"use client";

import { useActionState, useMemo, useState } from "react";
import { updateProfileAction } from "@/actions/profile";
import type { ProfileActionState } from "@/lib/validations/profile";

type ProfileFormProps = {
  initialName: string | null;
  initialSlug: string | null;
  initialTimezone: string;
};

type TimezoneGroup = {
  label: string;
  zones: readonly string[];
};

const TIMEZONE_GROUPS: readonly TimezoneGroup[] = [
  {
    label: "Universal",
    zones: ["UTC"],
  },
  {
    label: "Asia & Pacific",
    zones: [
      "Asia/Colombo",
      "Asia/Kolkata",
      "Asia/Dubai",
      "Asia/Singapore",
      "Asia/Tokyo",
      "Australia/Sydney",
    ],
  },
  {
    label: "Americas",
    zones: [
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
    ],
  },
  {
    label: "Europe",
    zones: ["Europe/London", "Europe/Berlin"],
  },
];

const INITIAL_STATE: ProfileActionState = {
  success: false,
};

export function ProfileForm({
  initialName,
  initialSlug,
  initialTimezone,
}: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [slugInput, setSlugInput] = useState(initialSlug ?? "");
  const [selectedTimezone, setSelectedTimezone] = useState(
    initialTimezone || "UTC"
  );
  const [timezoneSearch, setTimezoneSearch] = useState("");

  const previewSlug = slugInput.trim().toLowerCase() || "your-name";

  const filteredGroups = useMemo(() => {
    const knownZones = new Set(TIMEZONE_GROUPS.flatMap((g) => g.zones));
    const groups: TimezoneGroup[] = [...TIMEZONE_GROUPS];

    if (selectedTimezone && !knownZones.has(selectedTimezone)) {
      groups.unshift({
        label: "Current Timezone",
        zones: [selectedTimezone],
      });
    }

    const query = timezoneSearch.trim().toLowerCase();
    if (!query) {
      return groups;
    }

    return groups
      .map((group) => ({
        label: group.label,
        zones: group.zones.filter(
          (zone) =>
            zone.toLowerCase().includes(query) || zone === selectedTimezone
        ),
      }))
      .filter((group) => group.zones.length > 0);
  }, [selectedTimezone, timezoneSearch]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message ? (
        <div
          role={state.success ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            state.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {state.message}
        </div>
      ) : null}

      <div>
        <label
          htmlFor="name"
          className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
        >
          Display Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          defaultValue={initialName ?? ""}
          required
          minLength={2}
          maxLength={80}
          placeholder="Sarah Jenkins"
          aria-invalid={Boolean(state.fieldErrors?.name)}
          aria-describedby={state.fieldErrors?.name ? "name-error" : undefined}
          className="mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
        />
        {state.fieldErrors?.name ? (
          <p
            id="name-error"
            className="mt-1.5 text-sm text-red-600 dark:text-red-400"
          >
            {state.fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="slug"
          className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
        >
          Public Booking Slug
        </label>
        <div className="mt-1.5 flex rounded-lg border border-zinc-300 bg-white shadow-xs focus-within:border-zinc-900 focus-within:ring-1 focus-within:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-zinc-300 dark:focus-within:ring-zinc-300">
          <span className="inline-flex select-none items-center border-r border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-500 rounded-l-lg dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-400">
            /
          </span>
          <input
            id="slug"
            name="slug"
            type="text"
            value={slugInput}
            onChange={(e) => setSlugInput(e.target.value)}
            required
            minLength={3}
            maxLength={40}
            placeholder="sarah-jenkins"
            aria-invalid={Boolean(state.fieldErrors?.slug)}
            aria-describedby={
              state.fieldErrors?.slug ? "slug-error slug-preview" : "slug-preview"
            }
            className="block w-full rounded-r-lg bg-transparent px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
          />
        </div>
        <p
          id="slug-preview"
          className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400"
        >
          Live booking link preview:{" "}
          <span className="font-mono text-zinc-800 dark:text-zinc-200">
            /{previewSlug}
          </span>
        </p>
        {state.fieldErrors?.slug ? (
          <p
            id="slug-error"
            className="mt-1.5 text-sm text-red-600 dark:text-red-400"
          >
            {state.fieldErrors.slug}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="timezone"
          className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
        >
          Timezone
        </label>
        <input
          type="search"
          value={timezoneSearch}
          onChange={(e) => setTimezoneSearch(e.target.value)}
          placeholder="Filter timezones (e.g. Colombo, New_York, UTC)..."
          aria-label="Filter timezones"
          className="mt-1.5 block w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
        />
        <select
          id="timezone"
          name="timezone"
          value={selectedTimezone}
          onChange={(e) => setSelectedTimezone(e.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.timezone)}
          aria-describedby={
            state.fieldErrors?.timezone ? "timezone-error" : undefined
          }
          className="mt-2 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
        >
          {filteredGroups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {state.fieldErrors?.timezone ? (
          <p
            id="timezone-error"
            className="mt-1.5 text-sm text-red-600 dark:text-red-400"
          >
            {state.fieldErrors.timezone}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-end border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isPending ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </form>
  );
}
