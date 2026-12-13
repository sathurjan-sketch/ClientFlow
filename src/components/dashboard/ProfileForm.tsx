"use client";

import { useActionState, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarCog,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { resetDemoWorkspaceAction } from "@/actions/demo";
import { updateProfileAction } from "@/actions/profile";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ShareBookingKit } from "@/components/ui/ShareBookingKit";
import { Textarea } from "@/components/ui/Textarea";
import {
  formatSriLankanPhone,
  normalizeCurrency,
  SUPPORTED_CURRENCIES,
} from "@/lib/sri-lanka";
import type { ProfileActionState, ProfileField } from "@/lib/validations/profile";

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
  userEmail?: string;
  isDemo?: boolean;
};

type SettingsSection =
  | "general"
  | "profile"
  | "booking"
  | "notifications"
  | "appearance"
  | "security"
  | "demo";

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

const SETTINGS_NAV: ReadonlyArray<{
  key: SettingsSection;
  label: string;
  Icon: LucideIcon;
}> = [
  { key: "general", label: "General", Icon: SlidersHorizontal },
  { key: "profile", label: "Workspace Profile", Icon: Building2 },
  { key: "booking", label: "Booking Settings", Icon: CalendarCog },
  { key: "notifications", label: "Notifications", Icon: Bell },
  { key: "appearance", label: "Appearance", Icon: Palette },
  { key: "security", label: "Account & Security", Icon: ShieldCheck },
  { key: "demo", label: "Demo Workspace", Icon: Sparkles },
];

const FIELD_TO_SECTION: Record<ProfileField, SettingsSection> = {
  name: "general",
  currency: "general",
  timezone: "general",
  slug: "profile",
  phone: "profile",
  bio: "profile",
  businessAddress: "profile",
  mapUrl: "profile",
  cancellationNoticeHours: "booking",
};

const INITIAL_STATE: ProfileActionState = {
  success: false,
};

const emptySubscribe = () => () => {};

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
  userEmail,
  isDemo = false,
}: ProfileFormProps) {
  const router = useRouter();
  const [activeSection, setActiveSection] =
    useState<SettingsSection>("general");
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [isResettingDemo, startResetDemoTransition] = useTransition();
  const [demoResetFeedback, setDemoResetFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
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
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const currentTheme = mounted && theme === "dark" ? "dark" : "light";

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

  const errorSections = useMemo(() => {
    const set = new Set<SettingsSection>();
    if (!state.fieldErrors) return set;
    for (const [field, msg] of Object.entries(state.fieldErrors)) {
      if (msg && field in FIELD_TO_SECTION) {
        set.add(FIELD_TO_SECTION[field as ProfileField]);
      }
    }
    return set;
  }, [state.fieldErrors]);

  const isFormSection =
    activeSection === "general" ||
    activeSection === "profile" ||
    activeSection === "booking";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
      {/* Categorized Navigation */}
      <nav
        aria-label="Settings categories"
        className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
      >
        {SETTINGS_NAV.map(({ key, label, Icon }) => {
          const isActive = activeSection === key;
          const hasError = errorSections.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[38px] shrink-0 items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-[13.5px] whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                isActive
                  ? "bg-primary-soft font-semibold text-primary-soft-foreground"
                  : "font-medium text-muted hover:bg-surface-elevated hover:text-heading"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-primary" : "text-muted"
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </span>
              {hasError ? (
                <span
                  aria-label="Section has validation errors"
                  className="h-2 w-2 shrink-0 rounded-full bg-danger"
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Active Category Panels */}
      <div className="min-w-0 space-y-6">
        <form
          action={formAction}
          className={isFormSection ? "space-y-6" : "hidden"}
          noValidate
        >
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
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{state.message}</span>
            </div>
          ) : null}

          {/* Section 1: General */}
          <div className={activeSection === "general" ? "space-y-6" : "hidden"}>
            <Card>
              <CardHeader>
                <CardTitle>General Workspace Settings</CardTitle>
                <CardDescription>
                  Manage your display name, default ledger currency, and
                  business timezone.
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
          </div>

          {/* Section 2: Workspace Profile */}
          <div className={activeSection === "profile" ? "space-y-6" : "hidden"}>
            <Card>
              <CardHeader>
                <CardTitle>Public Storefront &amp; Contact</CardTitle>
                <CardDescription>
                  Displayed on your booking page, client receipts, and WhatsApp
                  links.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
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
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <span>View Storefront</span>
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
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
          </div>

          {/* Section 3: Booking Settings */}
          <div className={activeSection === "booking" ? "space-y-6" : "hidden"}>
            <Card>
              <CardHeader>
                <CardTitle>Booking Rules &amp; Policies</CardTitle>
                <CardDescription>
                  Control self-service reschedule/cancellation notice windows
                  and jump directly to schedule or service-level rules.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <Input
                  id="cancellationNoticeHours"
                  name="cancellationNoticeHours"
                  type="number"
                  label="Cancellation Notice (hours)"
                  min={0}
                  max={168}
                  step={1}
                  defaultValue={String(initialCancellationNoticeHours)}
                  hint="Minimum hours before an appointment when guests can still self-reschedule or cancel."
                  error={state.fieldErrors?.cancellationNoticeHours}
                />

                <div className="divide-y divide-border rounded-[10px] border border-border">
                  <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-heading">
                        Weekly Hours &amp; Sri Lankan Holidays
                      </p>
                      <p className="text-xs text-muted">
                        Configure open intervals, split breaks, and Poya/holiday
                        closures.
                      </p>
                    </div>
                    <Link
                      href="/dashboard/schedule"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      Manage Availability
                    </Link>
                  </div>

                  <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-heading">
                        Service Buffers, Min Notice &amp; Deposits
                      </p>
                      <p className="text-xs text-muted">
                        Buffer minutes, booking horizon, and deposit policies are
                        configured per service.
                      </p>
                    </div>
                    <Link
                      href="/dashboard/services"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      Manage Services
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex items-center justify-end">
            <Button type="submit" variant="primary" isLoading={isPending}>
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>

        {/* Section 4: Notifications */}
        {activeSection === "notifications" ? (
          <Card>
            <CardHeader>
              <CardTitle>Notifications &amp; Reminders</CardTitle>
              <CardDescription>
                Transactional emails and reminder jobs managed automatically for
                your bookings.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-border rounded-[10px] border border-border">
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-heading">
                      Provider Booking Alerts
                    </p>
                    <p className="text-xs text-muted">
                      Sent to{" "}
                      <span className="font-mono text-heading">
                        {userEmail || "your workspace email"}
                      </span>{" "}
                      on new or rescheduled bookings.
                    </p>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-heading">
                      Automated 24h &amp; 1h Client Reminders
                    </p>
                    <p className="text-xs text-muted">
                      Scheduled email reminders for clients with an email address
                      on file.
                    </p>
                  </div>
                  <Badge variant="primary">Automated</Badge>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-heading">
                      WhatsApp Follow-Up Preferences
                    </p>
                    <p className="text-xs text-muted">
                      Toggle per-client WhatsApp opt-in inside the Clients CRM
                      drawer.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/clients"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Open Clients
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Section 5: Appearance */}
        {activeSection === "appearance" ? (
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Choose how ClientFlow looks on this device: Crisp Light (default)
                or Midnight Dark mode. Your preference saves automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  aria-pressed={currentTheme === "light"}
                  className={`group rounded-[12px] border p-4 text-left transition-all duration-150 cursor-pointer ${
                    currentTheme === "light"
                      ? "border-primary bg-primary-soft/25 ring-2 ring-primary/20"
                      : "border-border bg-surface hover:border-primary/40"
                  }`}
                >
                  <div className="mb-3 overflow-hidden rounded-[8px] border border-[#E6EAF2] bg-[#F7F8FC] p-2.5">
                    <div className="flex items-center justify-between rounded-[6px] border border-[#E6EAF2] bg-white px-2.5 py-2">
                      <span className="h-2.5 w-14 rounded bg-[#172B4D]" />
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-8 rounded bg-[#3157D5]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0E9F9A]" />
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-heading">
                      Light Mode
                    </span>
                    {currentTheme === "light" ? (
                      <Badge variant="primary">Active</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Soft #F7F8FC canvas with crisp white cards &amp; Royal Blue
                    accents.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  aria-pressed={currentTheme === "dark"}
                  className={`group rounded-[12px] border p-4 text-left transition-all duration-150 cursor-pointer ${
                    currentTheme === "dark"
                      ? "border-primary bg-primary-soft/25 ring-2 ring-primary/20"
                      : "border-border bg-surface hover:border-primary/40"
                  }`}
                >
                  <div className="mb-3 overflow-hidden rounded-[8px] border border-[#2B394D] bg-[#101827] p-2.5">
                    <div className="flex items-center justify-between rounded-[6px] border border-[#2B394D] bg-[#182438] px-2.5 py-2">
                      <span className="h-2.5 w-14 rounded bg-[#F1F5F9]" />
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-8 rounded bg-[#7995FF]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#35C5B9]" />
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-heading">
                      Dark Mode
                    </span>
                    {currentTheme === "dark" ? (
                      <Badge variant="primary">Active</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Slate #101827 canvas with #182438 surfaces &amp; Royal Sky
                    accents.
                  </p>
                </button>
              </div>

              <ThemeToggle variant="segmented" />
            </CardContent>
          </Card>
        ) : null}

        {/* Section 6: Account & Security */}
        {activeSection === "security" ? (
          <Card>
            <CardHeader>
              <CardTitle>Account &amp; Privacy (PDPA)</CardTitle>
              <CardDescription>
                Manage account authentication, full workspace backups, and Sri
                Lanka PDPA compliance resources.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {userEmail ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface-elevated/50 px-4 py-3 text-sm">
                  <div>
                    <p className="text-xs font-medium text-muted">
                      Workspace Account Email
                    </p>
                    <p className="font-mono text-xs font-semibold text-heading">
                      {userEmail}
                    </p>
                  </div>
                  <Badge variant="success">Protected by Clerk</Badge>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/api/dashboard/account/export"
                  download
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download Full Data Backup (JSON)</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs font-medium text-muted">
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[36px] items-center gap-1.5 transition-colors hover:text-heading hover:underline"
                >
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Privacy Policy (PDPA)</span>
                </Link>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[36px] items-center gap-1.5 transition-colors hover:text-heading hover:underline"
                >
                  <FileText
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Terms of Service</span>
                </Link>
                <Link
                  href="/help"
                  className="inline-flex min-h-[36px] items-center gap-1.5 transition-colors hover:text-heading hover:underline"
                >
                  <HelpCircle
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Help &amp; Setup Guide</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Section 7: Demo Workspace */}
        {activeSection === "demo" ? (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Demo Workspace Controls</CardTitle>
                  <CardDescription>
                    Manage sample studio data and inspect the 4-step public
                    booking storefront.
                  </CardDescription>
                </div>
                <Badge variant={isDemo ? "accent" : "outline"}>
                  {isDemo ? "Demo Session Active" : "Live Workspace"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {demoResetFeedback ? (
                <Alert
                  variant={demoResetFeedback.success ? "success" : "danger"}
                >
                  {demoResetFeedback.message}
                </Alert>
              ) : null}

              {isDemo ? (
                <>
                  <div className="rounded-[10px] border border-accent-border bg-accent-soft/50 p-4 text-xs leading-relaxed text-heading">
                    You are currently exploring the{" "}
                    <strong>Studio Aura — Colombo</strong> demo workspace.
                    You can freely test creating bookings, recording payments,
                    editing services, and updating availability, then restore
                    the original 24 bookings, 14 clients, and 18 ledger entries
                    at any time.
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setDemoResetFeedback(null);
                        setResetDialogOpen(true);
                      }}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reset Demo Data</span>
                    </Button>
                    <Link
                      href="/studio-aura-colombo"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>Open Demo Storefront (/studio-aura-colombo)</span>
                    </Link>
                  </div>

                  <Dialog
                    open={resetDialogOpen}
                    onClose={() => !isResettingDemo && setResetDialogOpen(false)}
                    title="Reset Demo Workspace Data?"
                    subtitle="Studio Aura — Colombo"
                    maxWidthClass="max-w-md"
                  >
                    <div className="space-y-4">
                      <Alert variant="warning">
                        This will restore the original demo workspace data. Any
                        edits made during this demo preview will be replaced
                        with the baseline sample dataset.
                      </Alert>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isResettingDemo}
                          onClick={() => setResetDialogOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={isResettingDemo}
                          onClick={() => {
                            startResetDemoTransition(async () => {
                              const res = await resetDemoWorkspaceAction();
                              setDemoResetFeedback(res);
                              if (res.success) {
                                setResetDialogOpen(false);
                                router.refresh();
                              }
                            });
                          }}
                        >
                          {isResettingDemo
                            ? "Restoring..."
                            : "Confirm Reset Demo"}
                        </Button>
                      </div>
                    </div>
                  </Dialog>
                </>
              ) : (
                <>
                  <div className="rounded-[10px] border border-border bg-surface-elevated/55 p-4 text-xs leading-relaxed text-muted">
                    This is your live authenticated workspace. Backend security
                    rules disable demo data resets on live accounts so your real
                    bookings, client records, and ledger entries stay protected.
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href="/studio-aura-colombo"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>Preview Demo Storefront (/studio-aura-colombo)</span>
                    </Link>
                    {savedSlug ? (
                      <Link
                        href={`/${savedSlug}`}
                        className={buttonVariants({
                          variant: "primary",
                          size: "sm",
                        })}
                      >
                        <span>Open Your Storefront (/{savedSlug})</span>
                      </Link>
                    ) : null}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
