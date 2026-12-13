"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  side?: "right" | "left";
  children: ReactNode;
};

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  side = "right",
  children,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex ${
        side === "left" ? "justify-start" : "justify-end"
      }`}
    >
      <button
        type="button"
        aria-label="Close drawer"
        onClick={onClose}
        className="fixed inset-0 bg-[#172554]/40 backdrop-blur-[2px] transition-opacity duration-150 dark:bg-black/65"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto bg-surface p-5 shadow-[var(--shadow-popover)] dark:border-white/15 sm:p-6 ${
          side === "left"
            ? "border-r border-border"
            : "border-l border-border"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0">
            {subtitle ? (
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {subtitle}
              </p>
            ) : null}
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-heading">
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-surface-elevated hover:text-heading cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex flex-1 flex-col">{children}</div>
      </aside>
    </div>
  );
}
