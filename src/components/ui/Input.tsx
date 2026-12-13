import { useId, type ComponentProps, type ReactNode } from "react";

export type InputProps = ComponentProps<"input"> & {
  label?: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  leadingAddon?: ReactNode;
  containerClassName?: string;
};

export function Input({
  id,
  label,
  optional = false,
  hint,
  error,
  leadingAddon,
  containerClassName = "",
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [props["aria-describedby"], error ? errorId : null, hint ? hintId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const baseControl =
    "min-h-[44px] sm:min-h-[40px] w-full bg-surface text-sm text-heading placeholder:text-muted/75 transition-[border-color,box-shadow,background-color] duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/[0.04]";

  return (
    <div className={containerClassName}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-[13px] font-medium text-heading"
        >
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-muted">(optional)</span>
          ) : null}
        </label>
      ) : null}

      {leadingAddon ? (
        <div
          className={`flex overflow-hidden rounded-[8px] border bg-surface shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 focus-within:ring-2 dark:bg-white/[0.04] ${
            error
              ? "border-danger focus-within:border-danger focus-within:ring-danger/20"
              : "border-border focus-within:border-primary focus-within:ring-primary/15 dark:border-white/15"
          }`}
        >
          <span className="inline-flex select-none items-center border-r border-border bg-surface-elevated px-3.5 text-[13px] font-medium text-muted dark:border-white/15 dark:bg-white/[0.05]">
            {leadingAddon}
          </span>
          <input
            id={inputId}
            aria-invalid={Boolean(error) || props["aria-invalid"]}
            aria-describedby={describedBy}
            className={`${baseControl} rounded-r-[8px] px-3.5 py-2 dark:bg-transparent ${className}`}
            {...props}
          />
        </div>
      ) : (
        <input
          id={inputId}
          aria-invalid={Boolean(error) || props["aria-invalid"]}
          aria-describedby={describedBy}
          className={`${baseControl} rounded-[8px] border px-3.5 py-2 shadow-[var(--shadow-card)] focus:ring-2 ${
            error
              ? "border-danger focus:border-danger focus:ring-danger/20"
              : "border-border focus:border-primary focus:ring-primary/15 dark:border-white/15"
          } ${className}`}
          {...props}
        />
      )}

      {hint ? (
        <p id={hintId} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
