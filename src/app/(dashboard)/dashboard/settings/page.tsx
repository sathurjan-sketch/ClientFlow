import { Suspense } from "react";
import { ProfileForm } from "@/components/dashboard/ProfileForm";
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
      userEmail={user.email}
      isDemo={user.isDemo}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
      <div className="space-y-2">
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
      </div>
      <div className="space-y-6">
        <Skeleton className="h-72" />
        <Skeleton className="h-44" />
      </div>
    </div>
  );
}

export default function DashboardSettingsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Configure general workspace preferences, public profile, booking rules,
          notifications, theme, and PDPA backups.
        </p>
      </div>

      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
