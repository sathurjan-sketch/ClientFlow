import type { ComponentProps } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger-soft"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(23,37,84,0.16)] hover:bg-primary-hover focus-visible:ring-primary/40",
  secondary:
    "border border-border bg-surface text-heading shadow-[var(--shadow-card)] hover:bg-surface-elevated focus-visible:ring-primary/30 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:border-white/28 dark:hover:bg-white/[0.11]",
  outline:
    "border border-border bg-surface text-heading shadow-[var(--shadow-card)] hover:bg-surface-elevated focus-visible:ring-primary/30 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:border-white/28 dark:hover:bg-white/[0.11]",
  ghost:
    "bg-transparent text-muted hover:bg-surface-elevated hover:text-heading focus-visible:ring-primary/30 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white",
  "danger-soft":
    "border border-danger-border/60 bg-danger-soft text-danger hover:bg-danger/15 focus-visible:ring-danger/30",
  danger:
    "border border-danger-border bg-danger-soft text-danger hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:ring-danger/30 dark:hover:border-red-500 dark:hover:bg-red-600",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[40px] sm:min-h-[36px] px-3 py-1.5 text-[13px]",
  md: "min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm",
  lg: "min-h-[48px] sm:min-h-[44px] px-5 py-2.5 text-sm",
};

export function buttonVariants({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return [
    "inline-flex items-center justify-center gap-2 rounded-[8px] font-medium tracking-[-0.005em] transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 cursor-pointer",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

export type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  disabled,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
