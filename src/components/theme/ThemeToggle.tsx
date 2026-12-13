"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

type ThemeOption = "light" | "dark";

const OPTIONS: ReadonlyArray<{
  value: ThemeOption;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

const emptySubscribe = () => () => {};

type ThemeToggleProps = {
  variant?: "dropdown" | "segmented" | "compact";
};

export function ThemeToggle({ variant = "dropdown" }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const activeTheme: ThemeOption =
    mounted && (theme === "dark" || (theme !== "light" && resolvedTheme === "dark"))
      ? "dark"
      : "light";

  const activeOption =
    OPTIONS.find((item) => item.value === activeTheme) ?? OPTIONS[0];
  const ActiveIcon = activeOption.Icon;

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Appearance theme"
        className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-border bg-surface-elevated p-1"
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const isSelected = activeTheme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={isSelected}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                isSelected
                  ? "bg-surface text-primary shadow-[var(--shadow-card)] ring-1 ring-border"
                  : "text-muted hover:text-heading"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        role="group"
        aria-label="Theme switcher"
        className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-surface-elevated p-1"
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
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                isSelected
                  ? "bg-surface text-primary shadow-[var(--shadow-card)] ring-1 ring-border"
                  : "text-muted hover:text-heading"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${activeOption.label}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 text-[13px] font-medium text-heading shadow-[var(--shadow-card)] transition-colors duration-150 hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer"
      >
        <ActiveIcon
          className="h-3.5 w-3.5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span className="hidden whitespace-nowrap sm:inline">
          {activeOption.label}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Select appearance theme"
          className="absolute right-0 z-50 mt-2 w-36 rounded-[12px] border border-border bg-surface p-1 shadow-[var(--shadow-popover)]"
        >
          {OPTIONS.map(({ value, label, Icon }) => {
            const isSelected = activeTheme === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  setTheme(value);
                  setOpen(false);
                }}
                className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary-soft font-semibold text-primary-soft-foreground"
                    : "text-heading hover:bg-surface-elevated"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {isSelected ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
