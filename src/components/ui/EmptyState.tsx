import type { ReactNode } from "react";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[12px] border border-dashed border-border bg-surface px-5 py-8 text-center ${className}`}
    >
      {icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground dark:border dark:border-white/10 dark:bg-white/[0.08] dark:text-white">
          {icon}
        </div>
      ) : null}
      <h2 className="text-sm font-semibold text-heading sm:text-base">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted sm:text-sm">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
