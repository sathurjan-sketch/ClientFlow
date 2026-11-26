import { Suspense } from "react";
import { Users } from "lucide-react";
import { ClientsDirectory } from "@/components/dashboard/ClientsDirectory";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireCurrentUser } from "@/lib/auth";
import { getProviderCrmClients } from "@/lib/crm";

async function ClientsContent() {
  const user = await requireCurrentUser();
  const now = new Date();
  const clients = await getProviderCrmClients(user.id, now);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-heading">
              Clients &amp; CRM
            </h1>
            <Badge variant="teal">
              <Users className="h-3 w-3" aria-hidden="true" />
              <span>{clients.length} Total</span>
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Client directory aggregated by phone and email with private notes,
            visit history, and recorded spend.
          </p>
        </div>
      </div>

      <ClientsDirectory
        clients={clients}
        primaryCurrency={user.currency}
        providerTimezone={user.timezone}
      />
    </div>
  );
}

function ClientsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14" />
      <Skeleton className="h-16" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  );
}

export default function DashboardClientsPage() {
  return (
    <Suspense fallback={<ClientsSkeleton />}>
      <ClientsContent />
    </Suspense>
  );
}
