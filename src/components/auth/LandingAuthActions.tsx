"use client";

import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { ExploreDemoButton } from "@/components/auth/ExploreDemoButton";
import { buttonVariants } from "@/components/ui/Button";

type LandingAuthActionsProps = {
  variant: "header" | "hero" | "footer";
};

export function LandingAuthActions({ variant }: LandingAuthActionsProps) {
  if (variant === "hero") {
    return (
      <>
        <Show when="signed-in">
          <Link
            href="/dashboard"
            prefetch={true}
            className={buttonVariants({
              variant: "primary",
              size: "lg",
              className: "w-full sm:w-auto",
            })}
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>Go to Dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Show>

        <Show when="signed-out">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/sign-up"
            className={buttonVariants({
              variant: "primary",
              size: "lg",
              className: "w-full sm:w-auto",
            })}
          >
            <span>Start Free</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <ExploreDemoButton
            label="Explore Demo"
            variant="accent"
            size="lg"
            className="w-full sm:w-auto"
          />
        </Show>
      </>
    );
  }

  if (variant === "footer") {
    return (
      <>
        <Show when="signed-in">
          <Link
            href="/dashboard"
            className="py-1 font-medium text-primary transition-colors hover:text-heading"
          >
            Go to Dashboard
          </Link>
        </Show>

        <Show when="signed-out">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/sign-in"
            className="py-1 font-medium transition-colors hover:text-heading"
          >
            Sign In
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/sign-up"
            className="py-1 font-medium transition-colors hover:text-heading"
          >
            Get Started
          </a>
        </Show>
      </>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Show when="signed-in">
        <Link
          href="/dashboard"
          prefetch={true}
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Go to Dashboard</span>
        </Link>
        <UserButton />
      </Show>

      <Show when="signed-out">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/sign-in"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Sign In
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/sign-up"
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          Get Started
        </a>
      </Show>
    </div>
  );
}
