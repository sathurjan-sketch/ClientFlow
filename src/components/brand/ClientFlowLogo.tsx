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

function getBrandPalette(theme: ClientFlowLogoTheme): {
  badgeFill: string;
  badgeStroke: string;
  primaryNode: string;
  accentNode: string;
  flowStroke: string;
  wordmark: string;
  dot: string;
} {
  if (theme === "light") {
    return {
      badgeFill: "fill-[#172B4D]",
      badgeStroke: "stroke-[#3157D5]/40",
      primaryNode: "fill-[#3157D5]",
      accentNode: "fill-[#0E9F9A]",
      flowStroke: "stroke-[#FFFFFF]",
      wordmark: "text-[#172B4D]",
      dot: "text-[#0E9F9A]",
    };
  }
  if (theme === "dark") {
    return {
      badgeFill: "fill-[#1F2E47]",
      badgeStroke: "stroke-[#7995FF]/55",
      primaryNode: "fill-[#7995FF]",
      accentNode: "fill-[#35C5B9]",
      flowStroke: "stroke-[#F1F5F9]",
      wordmark: "text-[#F1F5F9]",
      dot: "text-[#35C5B9]",
    };
  }
  return {
    badgeFill: "fill-[#172B4D] dark:fill-[#1F2E47]",
    badgeStroke: "stroke-[#3157D5]/40 dark:stroke-[#7995FF]/55",
    primaryNode: "fill-[#3157D5] dark:fill-[#7995FF]",
    accentNode: "fill-[#0E9F9A] dark:fill-[#35C5B9]",
    flowStroke: "stroke-[#FFFFFF] dark:stroke-[#F1F5F9]",
    wordmark: "text-[#172B4D] dark:text-[#F1F5F9]",
    dot: "text-[#0E9F9A] dark:text-[#35C5B9]",
  };
}

export function ClientFlowBrandmark({
  className = "h-7 w-7",
  theme = "auto",
}: {
  className?: string;
  theme?: ClientFlowLogoTheme;
}) {
  const palette = getBrandPalette(theme);

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Midnight Navy geometric frame */}
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        strokeWidth="1.25"
        className={`${palette.badgeFill} ${palette.badgeStroke}`}
      />

      {/* Top-left Royal Blue scheduling slot */}
      <rect
        x="8.25"
        y="8.25"
        width="12.75"
        height="5.5"
        rx="2.75"
        className={palette.primaryNode}
      />

      {/* Bottom-right Teal confirmed slot */}
      <rect
        x="19.5"
        y="23"
        width="11.75"
        height="9.75"
        rx="3"
        className={palette.accentNode}
      />

      {/* Precision workflow connector & confirmed checkmark */}
      <g
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={palette.flowStroke}
      >
        <path d="M 21 11 H 25.5 A 4.25 4.25 0 0 1 29.75 15.25 A 4.25 4.25 0 0 1 25.5 19.5 H 14.5 A 4.25 4.25 0 0 0 10.25 23.75 A 4.25 4.25 0 0 0 14.5 28 H 19.5" />
        <path d="M 22.6 28.05 L 24.5 29.85 L 28.2 25.85" />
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
  const palette = getBrandPalette(theme);

  if (variant === "mark") {
    if (container === "circle-light") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E6EAF2] bg-white shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
        >
          <ClientFlowBrandmark className="h-full w-full" theme="light" />
          <span className="sr-only">ClientFlow</span>
        </span>
      );
    }

    if (container === "square-dark") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#172B4D] shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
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
