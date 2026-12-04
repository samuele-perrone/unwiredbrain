import { ImageResponse } from "next/og";
import { BrainMark } from "@/lib/brand-mark";

// iPhone home-screen icon (Add to Home Screen): the brain mark on ink.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0b0b" }}>
        <BrainMark size={140} color="#f2f2ef" />
      </div>
    ),
    size,
  );
}
