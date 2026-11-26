import type { ComponentProps } from "react";

export function Skeleton({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[10px] bg-surface-elevated ${className}`}
      {...props}
    />
  );
}
