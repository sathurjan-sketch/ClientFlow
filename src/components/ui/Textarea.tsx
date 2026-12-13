import { useId, type ComponentProps } from "react";

export type TextareaProps = ComponentProps<"textarea"> & {
  label?: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export function Textarea({
  id,
  label,
  optional = false,
  hint,
  error,
  containerClassName = "",
  className = "",
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const errorId = `${textareaId}-error`;
  const hintId = `${textareaId}-hint`;

  const describedBy =
    [props["aria-describedby"], error ? errorId : null, hint ? hintId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={containerClassName}>
      {label ? (
        <label
          htmlFor={textareaId}
          className="mb-1.5 block text-[13px] font-medium text-heading"
        >
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-muted">(optional)</span>
          ) : null}
        </label>
      ) : null}

      <textarea
        id={textareaId}
        aria-invalid={Boolean(error) || props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`w-full rounded-[8px] border bg-surface px-3.5 py-2.5 text-sm text-heading placeholder:text-muted/75 shadow-[var(--shadow-card)] transition-[border-color,box-shadow,background-color] duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/[0.04] ${
          error
            ? "border-danger focus:border-danger focus:ring-danger/20"
            : "border-border focus:border-primary focus:ring-primary/15 dark:border-white/15"
        } ${className}`}
        {...props}
      />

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
