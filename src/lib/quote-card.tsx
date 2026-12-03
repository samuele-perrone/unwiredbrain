import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fetch as ufetch, Agent } from "undici";

const agent = new Agent({ maxHeaderSize: 128 * 1024 });
const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/fonts/Chillax-Regular.otf")),
  readFile(join(process.cwd(), "assets/fonts/Chillax-Medium.otf")),
]);

/** Fetch the article image ourselves (with a timeout) so a slow or broken image never breaks the card. */
async function imageAsDataUri(src?: string): Promise<string | undefined> {
  if (!src) return undefined;
  try {
    const res = await ufetch(src, { dispatcher: agent, headers: { "user-agent": "Mozilla/5.0 (compatible; UnwiredBrain/0.1)" }, signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(jpeg|png|gif|webp)/.test(type)) return undefined;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4_000_000) return undefined;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return undefined;
  }
}

const LOGO = (size: number, color: string) => (
  <svg width={size} height={size} viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="96" fill="none" stroke={color} strokeWidth="7" />
    <path d="M10 131 H60 q6 0 6 6 V156 M77 156 V137 q0 -6 6 -6 H118 q6 0 6 6 V156 M135 156 V137 q0 -6 6 -6 H190" fill="none" stroke={color} strokeWidth="7" strokeLinejoin="round" />
    <rect x="54" y="154" width="34" height="46" rx="2" fill={color} />
    <rect x="113" y="154" width="34" height="46" rx="2" fill={color} />
  </svg>
);

export interface CardInput {
  comment: string;
  headline: string;
  source: string;
  image?: string;
  width: number;
  height: number;
}

/** Branded share card: Sam's comment in robin red on ink, the article image alongside, logo + source below. */
export async function quoteCard({ comment, headline, source, image, width, height }: CardInput) {
  const [regular, medium] = await fonts;
  const img = await imageAsDataUri(image);
  const square = width === height;
  const len = comment.length;
  // Bigger type when there's no image to share the space with.
  const base = img ? (square ? [46, 56, 68] : [36, 44, 54]) : square ? [56, 70, 86] : [44, 56, 70];
  const size = len > 160 ? base[0] : len > 90 ? base[1] : base[2];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: square ? "column" : "row", background: "#0a0b0b", color: "#f2f2ef", fontFamily: "Chillax" }}>
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" width={square ? width : Math.round(width * 0.38)} height={square ? Math.round(height * 0.38) : height} style={{ objectFit: "cover", opacity: 0.92 }} />
        )}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: square ? "48px 56px" : "56px 60px" }}>
          <div style={{ flex: 1, display: "flex", alignItems: img ? "flex-start" : "center", paddingBottom: 24 }}>
            <div style={{ display: "flex", borderLeft: "8px solid #ff6a5e", paddingLeft: 28, fontSize: size, lineHeight: 1.18, fontWeight: 500, color: "#ffffff" }}>
              {len > 260 ? comment.slice(0, 257) + "…" : comment}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: "75%" }}>
              <div style={{ fontSize: 24, color: "#b4b5b2", fontWeight: 400, lineHeight: 1.25 }}>{headline.length > 90 ? headline.slice(0, 87) + "…" : headline}</div>
              <div style={{ fontSize: 18, color: "#7b7d7c", letterSpacing: 2, textTransform: "uppercase" }}>{`via ${source}`}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {LOGO(56, "#f2f2ef")}
              <div style={{ display: "flex", flexDirection: "column", fontSize: 26, lineHeight: 0.95, fontWeight: 400 }}>
                <span>unwired</span>
                <span>brain</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Chillax", data: regular, weight: 400, style: "normal" },
        { name: "Chillax", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
