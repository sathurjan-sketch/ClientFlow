import { Suspense } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";

const signUpFallback = (
  <div
    role="status"
    aria-label="Loading sign up"
    className="flex h-96 w-full max-w-md flex-col items-center justify-center gap-3 rounded-[14px] border border-border bg-surface p-8 shadow-xs"
  >
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
    <p className="text-sm font-medium text-muted">Loading sign up...</p>
  </div>
);

export default function SignUpPage() {
  return (
    <main className="light flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center rounded-[10px] p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <ClientFlowLogo variant="stacked" theme="light" size="md" />
      </Link>
      <Suspense fallback={signUpFallback}>
        <SignUp
          fallback={signUpFallback}
          forceRedirectUrl="/dashboard"
          fallbackRedirectUrl="/dashboard"
          signInUrl="/sign-in"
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
