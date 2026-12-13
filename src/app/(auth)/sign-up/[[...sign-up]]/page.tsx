import { Suspense } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { ExploreDemoButton } from "@/components/auth/ExploreDemoButton";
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
              colorPrimary: "#3157D5",
              colorPrimaryForeground: "#FFFFFF",
              colorForeground: "#172B4D",
              colorMutedForeground: "#667085",
            },
          }}
        />
      </Suspense>

      <div className="mt-6 w-full max-w-md rounded-[12px] border border-border bg-surface p-4 text-center shadow-[var(--shadow-card)]">
        <p className="text-xs font-medium text-muted">
          Want to test ClientFlow with live sample bookings first?
        </p>
        <div className="mt-3 flex justify-center">
          <ExploreDemoButton
            label="Explore Demo Workspace"
            variant="accent"
            size="sm"
          />
        </div>
      </div>
    </main>
  );
}
