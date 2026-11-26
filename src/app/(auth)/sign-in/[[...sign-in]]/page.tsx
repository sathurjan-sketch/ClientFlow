import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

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
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Suspense fallback={signInFallback}>
        <SignIn
          fallback={signInFallback}
          fallbackRedirectUrl="/dashboard"
          signUpUrl="/sign-up"
        />
      </Suspense>
    </main>
  );
}
