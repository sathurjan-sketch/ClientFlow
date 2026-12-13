import type { ComponentProps } from "react";

export function Card({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={`rounded-[12px] border border-border bg-surface shadow-[var(--shadow-card)] transition-[border-color,background-color,box-shadow] duration-150 ${className}`}
      {...props}
    />
  );
}

export function CardHeader({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={`flex flex-col gap-1 border-b border-border px-5 py-3.5 sm:px-6 ${className}`}
      {...props}
    />
  );
}

export function CardTitle({
  className = "",
  ...props
}: ComponentProps<"h2">) {
  return (
    <h2
      className={`text-[15px] font-semibold tracking-[-0.015em] text-heading ${className}`}
      {...props}
    />
  );
}

export function CardDescription({
  className = "",
  ...props
}: ComponentProps<"p">) {
  return <p className={`text-[13px] text-muted ${className}`} {...props} />;
}

export function CardContent({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return <div className={`p-5 sm:p-6 ${className}`} {...props} />;
}
