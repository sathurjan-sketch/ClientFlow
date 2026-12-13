import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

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
          backgroundColor: "#172B4D",
          borderRadius: "40px",
          border: "4px solid #3157D5",
        }}
      >
        <svg
          width="136"
          height="136"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="6.5"
            y="6.25"
            width="13.5"
            height="6"
            rx="3"
            fill="#3157D5"
          />
          <rect
            x="20"
            y="23"
            width="13"
            height="10.5"
            rx="3.2"
            fill="#35C5B9"
          />
          <g
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 20 9.25 H 26 A 4.75 4.75 0 0 1 30.75 14 A 4.75 4.75 0 0 1 26 18.75 H 14 A 4.75 4.75 0 0 0 9.25 23.5 A 4.75 4.75 0 0 0 14 28.25 H 20" />
            <path d="M 23.4 28.4 L 25.5 30.4 L 29.6 26.1" />
          </g>
        </svg>
      </div>
    ),
    { ...size }
  );
}
