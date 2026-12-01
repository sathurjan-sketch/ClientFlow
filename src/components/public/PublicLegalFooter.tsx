import Link from "next/link";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";

export function PublicLegalFooter() {
  return (
    <footer className="mt-8 border-t border-border/70 pt-5 text-center text-xs text-muted print:hidden">
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <span className="inline-flex items-center gap-1.5">
          <span>Powered by</span>
          <Link
            href="/"
            className="inline-flex items-center rounded-[4px] transition-opacity hover:opacity-85"
          >
            <ClientFlowLogo variant="horizontal" theme="auto" size="xs" />
          </Link>
        </span>
        <Link
          href="/privacy"
          className="transition-colors hover:text-heading hover:underline"
        >
          Privacy Policy
        </Link>
        <Link
          href="/terms"
          className="transition-colors hover:text-heading hover:underline"
        >
          Terms of Service
        </Link>
        <Link
          href="/help"
          className="transition-colors hover:text-heading hover:underline"
        >
          Help Guide
        </Link>
      </div>
    </footer>
  );
}
