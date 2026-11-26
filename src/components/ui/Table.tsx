import type { ComponentProps } from "react";

export function Table({
  className = "",
  ...props
}: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto rounded-[12px] border border-border bg-surface shadow-xs">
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
      className={`border-b border-border bg-surface-elevated/60 text-xs font-semibold uppercase tracking-wider text-muted ${className}`}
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
      className={`transition-colors hover:bg-surface-elevated/50 ${className}`}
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
      className={`px-4 py-3 font-semibold whitespace-nowrap ${className}`}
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
