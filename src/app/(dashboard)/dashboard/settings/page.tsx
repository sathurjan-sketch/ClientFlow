import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth";
import { ProfileForm } from "@/components/dashboard/ProfileForm";

async function SettingsContent() {
  const user = await requireCurrentUser();

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-6 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Provider Profile
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Configure your display name, public booking link, and default
          timezone.
        </p>
      </div>
      <ProfileForm
        initialName={user.name}
        initialSlug={user.slug}
        initialTimezone={user.timezone}
      />
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-6 space-y-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-72 rounded bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
      <div className="space-y-5">
        <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-10 rounded bg-zinc-100 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

export default function DashboardSettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Manage your public booking identity and scheduling preferences.
        </p>
      </div>

      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
