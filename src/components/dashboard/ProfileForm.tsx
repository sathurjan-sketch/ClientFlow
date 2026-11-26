"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { updateProfileAction } from "@/actions/profile";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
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
    label: "Universal",
    zones: ["UTC"],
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
  const savedSlug = initialSlug?.trim() || null;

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
          className={`flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium ${
            state.success
              ? "border-success-border bg-success-soft text-success"
              : "border-danger-border bg-danger-soft text-danger"
          }`}
        >
          {state.success ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{state.message}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Business Profile</CardTitle>
          <CardDescription>
            How your name appears across your public booking storefront and
            client receipts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            id="name"
            name="name"
            type="text"
            label="Display Name"
            defaultValue={initialName ?? ""}
            required
            minLength={2}
            maxLength={80}
            placeholder="Sarah Jenkins"
            error={state.fieldErrors?.name}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Booking Page Link</CardTitle>
          <CardDescription>
            Claim a memorable URL slug to share directly with your clients.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            id="slug"
            name="slug"
            type="text"
            label="Public Booking Slug"
            leadingAddon="/"
            value={slugInput}
            onChange={(e) => setSlugInput(e.target.value)}
            required
            minLength={3}
            maxLength={40}
            placeholder="sarah-jenkins"
            error={state.fieldErrors?.slug}
          />

          <div className="flex flex-col gap-3 rounded-[10px] border border-border bg-surface-elevated/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">
                Live booking URL preview
              </p>
              <p className="mt-0.5 truncate font-mono text-sm font-semibold text-primary">
                /{previewSlug}
              </p>
            </div>
            {savedSlug ? (
              <div className="flex flex-wrap items-center gap-2">
                <CopyLinkButton
                  path={`/${savedSlug}`}
                  label="Copy Link"
                  copiedLabel="Copied"
                  variant="outline"
                  size="sm"
                />
                <Link
                  href={`/${savedSlug}`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <span>View</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Regional Preferences</CardTitle>
          <CardDescription>
            All availability windows and appointment reminders follow this IANA
            timezone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            type="search"
            label="Filter Timezones"
            value={timezoneSearch}
            onChange={(e) => setTimezoneSearch(e.target.value)}
            placeholder="Search (e.g. Colombo, New_York, UTC)..."
            aria-label="Filter timezones"
          />

          <Select
            id="timezone"
            name="timezone"
            label="Active Timezone"
            value={selectedTimezone}
            onChange={(e) => setSelectedTimezone(e.target.value)}
            error={state.fieldErrors?.timezone}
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
          </Select>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end">
        <Button type="submit" variant="primary" isLoading={isPending}>
          {isPending ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </form>
  );
}
