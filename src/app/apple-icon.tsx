import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

const GEAR_PATH =
  "M 19.90 10.08 L 22.86 10.44 L 22.86 13.56 L 19.90 13.92 L 19.52 14.81 L 21.37 17.16 L 19.16 19.37 L 16.81 17.52 L 15.92 17.90 L 15.56 20.86 L 12.44 20.86 L 12.08 17.90 L 11.19 17.52 L 8.84 19.37 L 6.63 17.16 L 8.48 14.81 L 8.10 13.92 L 5.14 13.56 L 5.14 10.44 L 8.10 10.08 L 8.48 9.19 L 6.63 6.84 L 8.84 4.63 L 11.19 6.48 L 12.08 6.10 L 12.44 3.14 L 15.56 3.14 L 15.92 6.10 L 16.81 6.48 L 19.16 4.63 L 21.37 6.84 L 19.52 9.19 Z";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0B1F44",
          borderRadius: "38px",
        }}
      >
        <svg
          width="132"
          height="112"
          viewBox="0 0 63 53"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            stroke="#4DB5FF"
            strokeWidth="2.5"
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
      </div>
    ),
    { ...size }
  );
}
