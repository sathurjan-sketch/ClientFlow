import { Suspense } from "react";
import Link from "next/link";
import { Download, FileText, HelpCircle, ShieldCheck } from "lucide-react";
import { ProfileForm } from "@/components/dashboard/ProfileForm";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { buttonVariants } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";

async function SettingsContent() {
  const user = await requireCurrentUser();

  return (
    <ProfileForm
      initialName={user.name}
      initialSlug={user.slug}
      initialTimezone={user.timezone}
      initialCurrency={user.currency}
      initialCancellationNoticeHours={user.cancellationNoticeHours}
      initialPhone={user.phone}
      initialBio={user.bio}
      initialBusinessAddress={user.businessAddress}
      initialMapUrl={user.mapUrl}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-72" />
      <Skeleton className="h-56" />
      <Skeleton className="h-60" />
    </div>
  );
}

export default function DashboardSettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your business identity, booking link, Sri Lankan localization,
          theme, and PDPA backups.
        </p>
      </div>

      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Choose how ClientFlow looks on this device: crisp Light, Midnight
            Navy Dark, or match your system preference.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeToggle variant="segmented" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account &amp; Privacy (PDPA)</CardTitle>
          <CardDescription>
            Export a complete JSON backup of your business profile, services,
            bookings, client CRM notes, and payment ledger, or review legal and
            support documentation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
    </div>
  );
}
