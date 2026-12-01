import Link from "next/link";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <Card className="w-full max-w-md text-center">
        <CardContent className="p-8">
          <Link href="/" className="mb-5 inline-flex items-center">
            <ClientFlowLogo variant="stacked" theme="auto" size="sm" />
          </Link>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
            404 &middot; Not Found
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-heading">
            Page or booking link not found
          </h1>
          <p className="mt-2 text-sm text-muted">
            The page or provider booking link you requested does not exist or
            may have moved.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className={buttonVariants({ variant: "primary" })}
            >
              Go Home
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Dashboard
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
