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
    mark: "h-4 w-auto",
    wordmark: "text-[15px]",
  },
  sm: {
    gap: "gap-2",
    mark: "h-6 w-auto",
    wordmark: "text-[19px]",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-8 w-auto",
    wordmark: "text-[23px]",
  },
  lg: {
    gap: "gap-3",
    mark: "h-10 w-auto",
    wordmark: "text-[29px]",
  },
};

const STACKED_SIZES: Record<
  ClientFlowLogoSize,
  { gap: string; mark: string; wordmark: string }
> = {
  xs: {
    gap: "gap-1.5",
    mark: "h-7 w-auto",
    wordmark: "text-base",
  },
  sm: {
    gap: "gap-2",
    mark: "h-9 w-auto",
    wordmark: "text-xl",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-12 w-auto",
    wordmark: "text-[26px]",
  },
  lg: {
    gap: "gap-3",
    mark: "h-16 w-auto",
    wordmark: "text-[34px]",
  },
};

const MARK_BARE_SIZES: Record<ClientFlowLogoSize, string> = {
  xs: "h-4 w-auto",
  sm: "h-6 w-auto",
  md: "h-8 w-auto",
  lg: "h-11 w-auto",
};

const MARK_CONTAINER_SIZES: Record<ClientFlowLogoSize, string> = {
  xs: "h-6 w-6 p-1",
  sm: "h-8 w-8 p-1.5",
  md: "h-10 w-10 p-2",
  lg: "h-14 w-14 p-2.5",
};

function getThemeColors(theme: ClientFlowLogoTheme): {
  icon: string;
  wordmark: string;
} {
  if (theme === "light") {
    return {
      icon: "text-[#0B1F44]",
      wordmark: "text-[#1246A8]",
    };
  }
  if (theme === "dark") {
    return {
      icon: "text-[#4DB5FF]",
      wordmark: "text-white",
    };
  }
  return {
    icon: "text-[var(--brand-icon)]",
    wordmark: "text-[var(--brand-wordmark)]",
  };
}

const GEAR_PATH =
  "M 19.90 10.08 L 22.86 10.44 L 22.86 13.56 L 19.90 13.92 L 19.52 14.81 L 21.37 17.16 L 19.16 19.37 L 16.81 17.52 L 15.92 17.90 L 15.56 20.86 L 12.44 20.86 L 12.08 17.90 L 11.19 17.52 L 8.84 19.37 L 6.63 17.16 L 8.48 14.81 L 8.10 13.92 L 5.14 13.56 L 5.14 10.44 L 8.10 10.08 L 8.48 9.19 L 6.63 6.84 L 8.84 4.63 L 11.19 6.48 L 12.08 6.10 L 12.44 3.14 L 15.56 3.14 L 15.92 6.10 L 16.81 6.48 L 19.16 4.63 L 21.37 6.84 L 19.52 9.19 Z";

export function ClientFlowBrandmark({
  className = "h-8 w-auto",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 63 53"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={GEAR_PATH} />
        <circle cx="14" cy="12" r="3" />

        <path d="M 22.86 12 H 28" />

        <rect x="28" y="6.8" width="24" height="10.4" rx="2.5" />
        <path d="M 33 12 H 39.5" />
        <path d="M 42.8 12 H 46" />

        <path d="M 52 12 H 54 A 4 4 0 0 1 58 16 V 24 A 4 4 0 0 1 54 28 H 45" />

        <rect x="21" y="22.8" width="24" height="10.4" rx="2.5" />
        <path d="M 26 28 H 32.5" />
        <path d="M 35.8 28 H 39" />

        <path d="M 21 28 H 10 A 4 4 0 0 0 6 32 V 40 A 4 4 0 0 0 10 44 H 14" />

        <rect x="14" y="38.8" width="24" height="10.4" rx="2.5" />
        <path d="M 19 44 H 25.5" />
        <path d="M 28.8 44 H 32" />

        <path d="M 38 44 H 43" />

        <rect x="43" y="38" width="12" height="12" rx="1.8" />
        <path d="M 46.2 44.3 L 48.3 46.5 L 52.2 41.7" />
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
  const colors = getThemeColors(theme);

  if (variant === "mark") {
    if (container === "circle-light") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#DCE3F0] bg-white text-[#0B1F44] shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
        >
          <ClientFlowBrandmark className="h-full w-full" />
          <span className="sr-only">ClientFlow</span>
        </span>
      );
    }

    if (container === "square-dark") {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#0B1F44] text-[#4DB5FF] shadow-xs ${MARK_CONTAINER_SIZES[size]} ${className}`}
        >
          <ClientFlowBrandmark className="h-full w-full" />
          <span className="sr-only">ClientFlow</span>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${colors.icon} ${className}`}
      >
        <ClientFlowBrandmark className={MARK_BARE_SIZES[size]} />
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
        <span className={`inline-flex items-center justify-center ${colors.icon}`}>
          <ClientFlowBrandmark className={stacked.mark} />
        </span>
        <span
          className={`font-sans font-bold lowercase leading-none tracking-[-0.03em] ${stacked.wordmark} ${colors.wordmark}`}
        >
          clientflow
        </span>
      </span>
    );
  }

  const horizontal = HORIZONTAL_SIZES[size];
  return (
    <span
      className={`inline-flex items-center select-none ${horizontal.gap} ${className}`}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center ${colors.icon}`}
      >
        <ClientFlowBrandmark className={horizontal.mark} />
      </span>
      <span
        className={`font-sans font-bold lowercase leading-none tracking-[-0.03em] ${horizontal.wordmark} ${colors.wordmark}`}
      >
        clientflow
      </span>
    </span>
  );
}
