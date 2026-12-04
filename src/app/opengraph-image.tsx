import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { TAGLINE } from "@/lib/site";
import { BrainMark } from "@/lib/brand-mark";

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
        <BrainMark size={260} color="#f2f2ef" />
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
