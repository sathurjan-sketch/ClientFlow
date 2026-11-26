"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { buttonVariants, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";

type CopyLinkButtonProps = {
  path: string;
  label?: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export function CopyLinkButton({
  path,
  label = "Copy Booking Link",
  copiedLabel = "Link Copied",
  variant = "outline",
  size = "sm",
  className = "",
}: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const resolvedUrl =
      path.startsWith("http://") || path.startsWith("https://")
        ? path
        : `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;

    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts; ignore silently.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-live="polite"
      className={buttonVariants({ variant, size, className })}
    >
      {copied ? (
        <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
