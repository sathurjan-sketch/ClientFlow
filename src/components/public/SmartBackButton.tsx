"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Show, useAuth } from "@clerk/nextjs";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";

function isSameOriginReferrer(): boolean {
  if (typeof window === "undefined" || !document.referrer) {
    return false;
  }

  try {
    return new URL(document.referrer).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function SmartBackButton() {
  const router = useRouter();
  const { isSignedIn } = useAuth();

  function handleBack() {
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      isSameOriginReferrer()
    ) {
      router.back();
      return;
    }

    router.push(isSignedIn ? "/dashboard" : "/");
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-heading"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>Back</span>
    </button>
  );
}

export function SignedInDashboardLink() {
  return (
    <Show when="signed-in">
      <Link
        href="/dashboard"
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <LayoutDashboard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span>Dashboard</span>
      </Link>
    </Show>
  );
}
