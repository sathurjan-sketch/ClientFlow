import { Suspense } from "react";
import { Download } from "lucide-react";
import { ClientsDirectory } from "@/components/dashboard/ClientsDirectory";
import { buttonVariants } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { getProviderCrmClients } from "@/lib/crm";

async function ClientsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, user] = await Promise.all([searchParams, requireCurrentUser()]);
  const initialSearch = q?.trim() ?? "";
  const now = new Date();
  const clients = await getProviderCrmClients(user.id, now);
  const canExport = clients.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-heading sm:text-[30px]">
            Clients &amp; CRM
          </h1>
          <p className="mt-1 text-sm text-muted">
            Deduplicated client profiles, visit counts, private session notes,
            and PDPA erasure tools.
          </p>
        </div>

        {canExport ? (
          <a
            href="/api/dashboard/clients/export"
            download="clientflow-clients.csv"
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "w-fit shrink-0",
            })}
          >
            <Download className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="Create a booking first so there are client records to export."
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "w-fit shrink-0",
            })}
          >
            <Download className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      <ClientsDirectory
        key={initialSearch}
        clients={clients}
        primaryCurrency={user.currency}
        providerTimezone={user.timezone}
        initialSearch={initialSearch}
      />
    </div>
  );
}

function ClientsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <Skeleton className="h-10" />
      <Skeleton className="h-64" />
    </div>
  );
}

export default function DashboardClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<ClientsSkeleton />}>
      <ClientsContent searchParams={searchParams} />
    </Suspense>
  );
}
