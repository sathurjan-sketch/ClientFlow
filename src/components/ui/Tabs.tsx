import Link from "next/link";

export type TabItem = {
  key: string;
  label: string;
  count?: number;
  href?: string;
};

type TabsProps = {
  items: readonly TabItem[];
  activeKey: string;
  onChange?: (key: string) => void;
  variant?: "underline" | "pill";
  ariaLabel?: string;
  className?: string;
};

export function Tabs({
  items,
  activeKey,
  onChange,
  variant = "underline",
  ariaLabel = "Section tabs",
  className = "",
}: TabsProps) {
  return (
    <nav
      aria-label={ariaLabel}
      className={`flex items-center gap-1 overflow-x-auto no-scrollbar ${
        variant === "underline"
          ? "border-b border-border"
          : "rounded-[10px] border border-border bg-surface-elevated p-1"
      } ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const classes =
          variant === "underline"
            ? `inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                isActive
                  ? "border-primary font-semibold text-primary dark:border-[#6366F1] dark:text-white"
                  : "border-transparent text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
              }`
            : `inline-flex min-h-[38px] sm:min-h-[34px] shrink-0 items-center gap-2 rounded-[7px] px-3 py-1 text-[12px] font-medium whitespace-nowrap transition-all duration-150 ${
                isActive
                  ? "bg-surface text-heading shadow-[var(--shadow-card)] ring-1 ring-border font-semibold dark:bg-white/[0.12] dark:text-white dark:ring-white/20"
                  : "text-muted hover:text-heading dark:text-slate-300 dark:hover:text-white"
              }`;

        const countBadge =
          typeof item.count === "number" ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                isActive
                  ? "bg-primary-soft text-primary-soft-foreground dark:bg-white/[0.14] dark:text-white"
                  : "bg-surface-elevated text-muted dark:bg-white/[0.06] dark:text-slate-300"
              }`}
            >
              {item.count}
            </span>
          ) : null;

        if (item.href) {
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={classes}
            >
              <span>{item.label}</span>
              {countBadge}
            </Link>
          );
        }

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange?.(item.key)}
            aria-pressed={isActive}
            className={`${classes} cursor-pointer`}
          >
            <span>{item.label}</span>
            {countBadge}
          </button>
        );
      })}
    </nav>
  );
}
