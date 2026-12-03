import { Suspense } from "react";
import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";

const signInFallback = (
  <div
    role="status"
    aria-label="Loading sign in"
    className="flex h-96 w-full max-w-md flex-col items-center justify-center gap-3 rounded-[14px] border border-border bg-surface p-8 shadow-xs"
  >
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
    <p className="text-sm font-medium text-muted">Loading sign in...</p>
  </div>
);

export default function SignInPage() {
  return (
    <main className="light flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center rounded-[10px] p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <ClientFlowLogo variant="stacked" theme="light" size="md" />
      </Link>
      <Suspense fallback={signInFallback}>
        <SignIn
          fallback={signInFallback}
          forceRedirectUrl="/dashboard"
          fallbackRedirectUrl="/dashboard"
          signUpUrl="/sign-up"
          appearance={{
            variables: {
              colorPrimary: "#1246A8",
              colorPrimaryForeground: "#FFFFFF",
              colorForeground: "#0B1F44",
              colorMutedForeground: "#5B6B88",
            },
          }}
        />
      </Suspense>
    </main>
  );
}
