import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

export type AlertVariant = "info" | "success" | "warning" | "danger";

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  info: "border-primary-border bg-primary-soft text-primary-soft-foreground",
  success: "border-success-border bg-success-soft text-success",
  warning: "border-warning-border bg-warning-soft text-warning",
  danger: "border-danger-border bg-danger-soft text-danger",
};

const DEFAULT_ICONS: Record<AlertVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
};

type AlertProps = {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
  className?: string;
};

export function Alert({
  variant = "info",
  title,
  children,
  icon,
  action,
  role,
  className = "",
}: AlertProps) {
  const Icon = DEFAULT_ICONS[variant];
  const resolvedRole =
    role ?? (variant === "danger" || variant === "warning" ? "alert" : "status");

  return (
    <div
      role={resolvedRole}
      className={`flex flex-col gap-3 rounded-[10px] border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between ${VARIANT_CLASSES[variant]} ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0">
          {icon ?? <Icon className="h-4 w-4" aria-hidden="true" />}
        </span>
        <div className="min-w-0 space-y-0.5">
          {title ? <p className="font-semibold">{title}</p> : null}
          <div className="text-xs leading-relaxed sm:text-sm">{children}</div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
