"use client";

type SwitchProps = {
  id?: string;
  checked: boolean;
  onCheckedChange: (nextChecked: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  "aria-label"?: string;
};

export function Switch({
  id,
  checked,
  onCheckedChange,
  disabled = false,
  label,
  description,
  "aria-label": ariaLabel,
}: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-[8px] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
          checked
            ? "bg-primary"
            : "bg-surface-elevated ring-1 ring-inset ring-border"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150 ${
            checked
              ? "translate-x-5 bg-primary-foreground"
              : "translate-x-0.5 bg-muted/70"
          }`}
        />
      </span>
      {label || description ? (
        <span className="min-w-0">
          {label ? (
            <span className="block text-sm font-semibold text-heading">
              {label}
            </span>
          ) : null}
          {description ? (
            <span className="block text-xs text-muted">{description}</span>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}
