import { Suspense } from "react";
import { ProfileForm } from "@/components/dashboard/ProfileForm";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your business identity, Sri Lankan localization, public booking
          URL, and workspace theme.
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
            Teal Dark, or match your system preference.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeToggle variant="segmented" />
        </CardContent>
      </Card>
    </div>
  );
}
