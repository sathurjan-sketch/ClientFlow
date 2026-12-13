import type { ComponentProps } from "react";

export function Table({
  className = "",
  ...props
}: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto rounded-[12px] border border-border bg-surface shadow-[var(--shadow-card)]">
      <table
        className={`w-full border-collapse text-left text-sm ${className}`}
        {...props}
      />
    </div>
  );
}

export function TableHeader({
  className = "",
  ...props
}: ComponentProps<"thead">) {
  return (
    <thead
      className={`border-b border-border bg-surface-elevated/55 text-[12px] font-medium tracking-[0.01em] text-muted ${className}`}
      {...props}
    />
  );
}

export function TableBody({
  className = "",
  ...props
}: ComponentProps<"tbody">) {
  return (
    <tbody
      className={`divide-y divide-border text-heading ${className}`}
      {...props}
    />
  );
}

export function TableRow({
  className = "",
  ...props
}: ComponentProps<"tr">) {
  return (
    <tr
      className={`transition-colors duration-150 hover:bg-surface-hover ${className}`}
      {...props}
    />
  );
}

export function TableHead({
  className = "",
  ...props
}: ComponentProps<"th">) {
  return (
    <th
      className={`px-4 py-2.5 font-medium whitespace-nowrap ${className}`}
      {...props}
    />
  );
}

export function TableCell({
  className = "",
  ...props
}: ComponentProps<"td">) {
  return <td className={`px-4 py-3.5 align-middle ${className}`} {...props} />;
}
