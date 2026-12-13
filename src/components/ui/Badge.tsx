import type { ComponentProps } from "react";

export type BadgeVariant =
  | "default"
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "outline";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default:
    "bg-surface-elevated text-heading ring-1 ring-inset ring-border",
  primary:
    "bg-primary-soft text-primary-soft-foreground ring-1 ring-inset ring-primary-border",
  accent:
    "bg-accent-soft text-accent-soft-foreground ring-1 ring-inset ring-accent-border",
  success:
    "bg-success-soft text-success ring-1 ring-inset ring-success-border",
  warning:
    "bg-warning-soft text-warning ring-1 ring-inset ring-warning-border",
  danger:
    "bg-danger-soft text-danger ring-1 ring-inset ring-danger-border",
  outline:
    "bg-transparent text-muted ring-1 ring-inset ring-border",
};

export type BadgeProps = ComponentProps<"span"> & {
  variant?: BadgeVariant;
};

export function Badge({
  variant = "default",
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap transition-colors duration-150 ${BADGE_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
