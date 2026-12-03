import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { TAGLINE } from "@/lib/site";

export const alt = "Unwired Brain: the news that matters, plus one honest take.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default share image for the home page and any page without its own. */
export default async function Image() {
  const [regular, medium] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Chillax-Regular.otf")),
    readFile(join(process.cwd(), "assets/fonts/Chillax-Medium.otf")),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 64, padding: "0 96px", background: "#0a0b0b", color: "#f2f2ef", fontFamily: "Chillax" }}>
        <svg width="240" height="240" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" fill="none" stroke="#f2f2ef" strokeWidth="7" />
          <path d="M10 131 H60 q6 0 6 6 V156 M77 156 V137 q0 -6 6 -6 H118 q6 0 6 6 V156 M135 156 V137 q0 -6 6 -6 H190" fill="none" stroke="#f2f2ef" strokeWidth="7" strokeLinejoin="round" />
          <rect x="54" y="154" width="34" height="46" rx="2" fill="#f2f2ef" />
          <rect x="113" y="154" width="34" height="46" rx="2" fill="#f2f2ef" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 104, lineHeight: 0.92, fontWeight: 400 }}>
            <span>unwired</span>
            <span>brain</span>
          </div>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 500, color: "#ff7a6e", maxWidth: 640 }}>{TAGLINE}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Chillax", data: regular, weight: 400 }, { name: "Chillax", data: medium, weight: 500 }] },
  );
}
