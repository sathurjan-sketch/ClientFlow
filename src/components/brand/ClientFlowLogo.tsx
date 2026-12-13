export type ClientFlowLogoVariant = "horizontal" | "primary" | "stacked" | "mark";
export type ClientFlowLogoTheme = "auto" | "light" | "dark";
export type ClientFlowLogoSize = "xs" | "sm" | "md" | "lg";
export type ClientFlowMarkContainer = "none" | "circle-light" | "square-dark";

type ClientFlowLogoProps = {
  variant?: ClientFlowLogoVariant;
  theme?: ClientFlowLogoTheme;
  size?: ClientFlowLogoSize;
  container?: ClientFlowMarkContainer;
  className?: string;
};

const HORIZONTAL_SIZES: Record<
  ClientFlowLogoSize,
  { gap: string; mark: string; wordmark: string }
> = {
  xs: {
    gap: "gap-1.5",
    mark: "h-5 w-5",
    wordmark: "text-[15px]",
  },
  sm: {
    gap: "gap-2",
    mark: "h-6 w-6",
    wordmark: "text-[18px]",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-7 w-7",
    wordmark: "text-[21px]",
  },
  lg: {
    gap: "gap-3",
    mark: "h-9 w-9",
    wordmark: "text-[27px]",
  },
};

const STACKED_SIZES: Record<
  ClientFlowLogoSize,
  { gap: string; mark: string; wordmark: string }
> = {
  xs: {
    gap: "gap-1.5",
    mark: "h-7 w-7",
    wordmark: "text-base",
  },
  sm: {
    gap: "gap-2",
    mark: "h-9 w-9",
    wordmark: "text-xl",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-11 w-11",
    wordmark: "text-[24px]",
  },
  lg: {
    gap: "gap-3",
    mark: "h-14 w-14",
    wordmark: "text-[32px]",
  },
};

const MARK_BARE_SIZES: Record<ClientFlowLogoSize, string> = {
  xs: "h-5 w-5",
  sm: "h-6 w-6",
  md: "h-8 w-8",
  lg: "h-11 w-11",
};

const MARK_CONTAINER_SIZES: Record<ClientFlowLogoSize, string> = {
  xs: "h-6 w-6 p-0.5",
  sm: "h-8 w-8 p-1",
  md: "h-10 w-10 p-1.5",
  lg: "h-14 w-14 p-2",
};

function getBadgePalette(theme: ClientFlowLogoTheme): {
  badgeFill: string;
  badgeStroke: string;
  nodeFill: string;
  wordmark: string;
  dot: string;
} {
  if (theme === "light") {
    return {
      badgeFill: "fill-[#172554]",
      badgeStroke: "stroke-[#4F46E5]/30",
      nodeFill: "fill-[#4F46E5]",
      wordmark: "text-[#172554]",
      dot: "text-[#4F46E5]",
    };
  }
  if (theme === "dark") {
    return {
      badgeFill: "fill-[#6366F1]",
      badgeStroke: "stroke-[#818CF8]",
      nodeFill: "fill-[#172554]",
      wordmark: "text-white",
      dot: "text-[#818CF8]",
    };
  }
  return {
    badgeFill: "fill-[#172554] dark:fill-[#6366F1]",
    badgeStroke: "stroke-[#4F46E5]/30 dark:stroke-[#818CF8]",
    nodeFill: "fill-[#4F46E5] dark:fill-[#172554]",
    wordmark: "text-[#172554] dark:text-white",
    dot: "text-[#4F46E5] dark:text-[#818CF8]",
  };
}

export function ClientFlowBrandmark({
  className = "h-7 w-7",
  theme = "auto",
}: {
  className?: string;
  theme?: ClientFlowLogoTheme;
}) {
  const palette = getBadgePalette(theme);

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Midnight Navy / Indigo geometric badge container */}
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        strokeWidth="1.25"
        className={`${palette.badgeFill} ${palette.badgeStroke}`}
      />

      {/* Top-left scheduling slot node */}
      <rect
        x="8.5"
        y="8.25"
        width="12.5"
        height="5.5"
        rx="2.75"
        className={palette.nodeFill}
      />

      {/* Bottom-right confirmed slot node */}
      <rect
        x="19.5"
        y="23.25"
        width="11.5"
        height="9.5"
        rx="3"
        className={palette.nodeFill}
      />

      {/* Interlocking workflow flow path & precision checkmark */}
      <g
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 21 11 H 25.5 A 4.25 4.25 0 0 1 29.75 15.25 A 4.25 4.25 0 0 1 25.5 19.5 H 14.5 A 4.25 4.25 0 0 0 10.25 23.75 A 4.25 4.25 0 0 0 14.5 28 H 19.5" />
        <path d="M 22.6 28.1 L 24.5 29.9 L 28.2 25.9" />
      </g>
    </svg>
  );
}

export function ClientFlowLogo({
  variant = "horizontal",
  theme = "auto",
  size = "md",
  container = "none",
  className = "",
}: ClientFlowLogoProps) {
  const palette = getBadgePalette(theme);

  if (variant === "mark") {
    if (container === "circle-light") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
        >
          <ClientFlowBrandmark className="h-full w-full" theme="light" />
          <span className="sr-only">ClientFlow</span>
        </span>
      );
    }

    if (container === "square-dark") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#172554] shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
        >
          <ClientFlowBrandmark className="h-full w-full" theme="dark" />
          <span className="sr-only">ClientFlow</span>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`}
      >
        <ClientFlowBrandmark className={MARK_BARE_SIZES[size]} theme={theme} />
        <span className="sr-only">ClientFlow</span>
      </span>
    );
  }

  if (variant === "stacked") {
    const stacked = STACKED_SIZES[size];
    return (
      <span
        className={`inline-flex flex-col items-center justify-center text-center select-none ${stacked.gap} ${className}`}
      >
        <span className="inline-flex items-center justify-center">
          <ClientFlowBrandmark className={stacked.mark} theme={theme} />
        </span>
        <span
          className={`font-sans font-bold lowercase leading-none tracking-tight ${stacked.wordmark} ${palette.wordmark}`}
        >
          clientflow
          <span aria-hidden="true" className={palette.dot}>
            .
          </span>
        </span>
      </span>
    );
  }

  const horizontal = HORIZONTAL_SIZES[size];
  return (
    <span
      className={`inline-flex items-center select-none ${horizontal.gap} ${className}`}
    >
      <span className="inline-flex shrink-0 items-center justify-center">
        <ClientFlowBrandmark className={horizontal.mark} theme={theme} />
      </span>
      <span
        className={`font-sans font-bold lowercase leading-none tracking-tight ${horizontal.wordmark} ${palette.wordmark}`}
      >
        clientflow
        <span aria-hidden="true" className={palette.dot}>
          .
        </span>
      </span>
    </span>
  );
}
