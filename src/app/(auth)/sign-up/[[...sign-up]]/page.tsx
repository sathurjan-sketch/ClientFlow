import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

const signUpFallback = (
  <div
    role="status"
    aria-label="Loading sign up"
    className="flex h-96 w-full max-w-md flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
  >
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100" />
    <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
      Loading sign up...
    </p>
  </div>
);

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <Suspense fallback={signUpFallback}>
        <SignUp
          fallback={signUpFallback}
          fallbackRedirectUrl="/dashboard"
          signInUrl="/sign-in"
        />
      </Suspense>
    </main>
  );
}
