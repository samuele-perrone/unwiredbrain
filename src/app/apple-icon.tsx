import { ImageResponse } from "next/og";

// iPhone home-screen icon (Add to Home Screen): the filled piano mark on ink.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0b0b" }}>
        <svg width="132" height="132" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="94" fill="none" stroke="#f2f2ef" strokeWidth="8" />
          <path d="M12 128 H58 q8 0 8 8 V154 M78 154 V136 q0 -8 8 -8 H114 q8 0 8 8 V154 M134 154 V136 q0 -8 8 -8 H188" fill="none" stroke="#f2f2ef" strokeWidth="8" strokeLinejoin="round" />
          <rect x="52" y="152" width="36" height="48" rx="3" fill="#f2f2ef" />
          <rect x="112" y="152" width="36" height="48" rx="3" fill="#f2f2ef" />
        </svg>
      </div>
    ),
    size,
  );
}
