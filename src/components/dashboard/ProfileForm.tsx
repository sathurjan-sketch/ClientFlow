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
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ShareBookingKit } from "@/components/ui/ShareBookingKit";
import { Textarea } from "@/components/ui/Textarea";
import {
  formatSriLankanPhone,
  normalizeCurrency,
  SUPPORTED_CURRENCIES,
} from "@/lib/sri-lanka";
import type { ProfileActionState } from "@/lib/validations/profile";

type ProfileFormProps = {
  initialName: string | null;
  initialSlug: string | null;
  initialTimezone: string;
  initialCurrency: string;
  initialCancellationNoticeHours: number;
  initialPhone: string | null;
  initialBio: string | null;
  initialBusinessAddress: string | null;
  initialMapUrl: string | null;
};

type TimezoneGroup = {
  label: string;
  zones: readonly string[];
};

const TIMEZONE_GROUPS: readonly TimezoneGroup[] = [
  {
    label: "Sri Lanka & Asia",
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
  initialCurrency,
  initialCancellationNoticeHours,
  initialPhone,
  initialBio,
  initialBusinessAddress,
  initialMapUrl,
}: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [slugInput, setSlugInput] = useState(initialSlug ?? "");
  const [selectedTimezone, setSelectedTimezone] = useState(
    initialTimezone || "Asia/Colombo"
  );
  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    normalizeCurrency(initialCurrency)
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
            Displayed on your public storefront, client booking confirmations,
            and WhatsApp contact buttons.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Input
            id="name"
            name="name"
            type="text"
            label="Business / Display Name"
            defaultValue={initialName ?? ""}
            required
            minLength={2}
            maxLength={80}
            placeholder="Colombo Wellness Studio"
            error={state.fieldErrors?.name}
          />

          <Input
            id="phone"
            name="phone"
            type="tel"
            label="WhatsApp Mobile Number"
            optional
            defaultValue={formatSriLankanPhone(initialPhone)}
            placeholder="077 123 4567"
            hint="Sri Lankan mobile format accepted (e.g., 077 123 4567 or +94 77 123 4567)."
            error={state.fieldErrors?.phone}
          />

          <Textarea
            id="bio"
            name="bio"
            label="Short Bio / Tagline"
            optional
            rows={2}
            maxLength={300}
            defaultValue={initialBio ?? ""}
            placeholder="Licensed physiotherapy & wellness consultations in Colombo."
            error={state.fieldErrors?.bio}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              id="businessAddress"
              name="businessAddress"
              type="text"
              label="Business Address"
              optional
              maxLength={200}
              defaultValue={initialBusinessAddress ?? ""}
              placeholder="42 Galle Road, Colombo 03"
              error={state.fieldErrors?.businessAddress}
            />

            <Input
              id="mapUrl"
              name="mapUrl"
              type="url"
              label="Google Maps Link"
              optional
              maxLength={500}
              defaultValue={initialMapUrl ?? ""}
              placeholder="https://maps.google.com/?q=..."
              error={state.fieldErrors?.mapUrl}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Booking Page Link</CardTitle>
          <CardDescription>
            Claim a memorable URL slug and share it via WhatsApp or QR code.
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
            placeholder="colombo-wellness"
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
              <Link
                href={`/${savedSlug}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <span>View Storefront</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {savedSlug ? (
            <ShareBookingKit
              mode="compact"
              path={`/${savedSlug}`}
              title={initialName || savedSlug}
              filenameSlug={savedSlug}
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Regional Preferences &amp; Policy</CardTitle>
          <CardDescription>
            Choose your default currency, timezone, and guest self-service
            cancellation notice period.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              id="currency"
              name="currency"
              label="Default Currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              hint="Existing services keep their saved currency."
              error={state.fieldErrors?.currency}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code === "LKR"
                    ? "LKR — Sri Lankan Rupee (Rs.)"
                    : "USD — US Dollar ($)"}
                </option>
              ))}
            </Select>

            <Input
              id="cancellationNoticeHours"
              name="cancellationNoticeHours"
              type="number"
              label="Cancellation Notice (hours)"
              min={0}
              max={168}
              step={1}
              defaultValue={String(initialCancellationNoticeHours)}
              hint="Minimum notice for guest self-reschedule/cancel."
              error={state.fieldErrors?.cancellationNoticeHours}
            />
          </div>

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
