import { useId, type ComponentProps } from "react";

export type SelectProps = ComponentProps<"select"> & {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export function Select({
  id,
  label,
  hint,
  error,
  containerClassName = "",
  className = "",
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;

  const describedBy =
    [props["aria-describedby"], error ? errorId : null, hint ? hintId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={containerClassName}>
      {label ? (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-[13px] font-medium text-heading"
        >
          {label}
        </label>
      ) : null}

      <select
        id={selectId}
        aria-invalid={Boolean(error) || props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`min-h-[44px] sm:min-h-[40px] w-full rounded-[8px] border bg-surface px-3.5 py-2 text-sm text-heading shadow-[var(--shadow-card)] transition-[border-color,box-shadow,background-color] duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/[0.04] ${
          error
            ? "border-danger focus:border-danger focus:ring-danger/20"
            : "border-border focus:border-primary focus:ring-primary/15 dark:border-white/15"
        } ${className}`}
        {...props}
      >
        {children}
      </select>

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
