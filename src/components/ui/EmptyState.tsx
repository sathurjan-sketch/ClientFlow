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
      className={`flex flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-5 py-8 text-center shadow-[var(--shadow-card)] ${className}`}
    >
      {icon ? (
        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-surface-elevated text-primary dark:border-white/15 dark:bg-white/[0.06] dark:text-[#818CF8]">
          {icon}
        </div>
      ) : null}
      <h2 className="text-sm font-semibold text-heading sm:text-[15px]">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
