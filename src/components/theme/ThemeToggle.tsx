"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

type ThemeOption = "light" | "dark" | "system";

const OPTIONS: ReadonlyArray<{
  value: ThemeOption;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

const emptySubscribe = () => () => {};

type ThemeToggleProps = {
  variant?: "compact" | "segmented";
};

export function ThemeToggle({ variant = "compact" }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeTheme = mounted ? (theme ?? "light") : "light";

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Appearance theme"
        className="grid grid-cols-3 gap-2 rounded-[10px] border border-border bg-surface-elevated p-1"
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const isSelected = activeTheme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={isSelected}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                isSelected
                  ? "bg-surface text-heading shadow-xs ring-1 ring-border"
                  : "text-muted hover:text-heading"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      className="grid grid-cols-3 gap-1 rounded-[10px] border border-border bg-surface-elevated p-1"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const isSelected = activeTheme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={isSelected}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] px-2 text-xs font-medium transition-all duration-150 ${
              isSelected
                ? "bg-surface text-primary shadow-xs ring-1 ring-border"
                : "text-muted hover:text-heading"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
