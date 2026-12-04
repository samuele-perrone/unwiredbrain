// Regenerates the brand files from src/lib/brand-mark-svg.ts: the favicon and the social avatars.
// Run: node scripts/brand-assets.mts
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { markSvg } from "../src/lib/brand-mark-svg.ts";

const INK = "#0a0b0b";
const PAPER = "#f2f2ef";

// Favicon: ink disc with a paper mark, inverted in dark browser tabs.
const fav = markSvg({ color: "PAPER", bg: "INK", shape: "circle", pad: 0.1, stroke: 20 })
  .replace(/fill="INK"/, 'class="disc"')
  .replace(/stroke="PAPER"/, 'class="ink-s"')
  .replace(/fill="PAPER"/, 'class="ink-f"')
  .replace(
    /(<svg[^>]*>)/,
    `$1<style>.disc{fill:${INK}}.ink-s{stroke:${PAPER}}.ink-f{fill:${PAPER}}@media (prefers-color-scheme: dark){.disc{fill:${PAPER}}.ink-s{stroke:${INK}}.ink-f{fill:${INK}}}</style>`,
  );
await writeFile("src/app/icon.svg", fav + "\n");

// Social avatars and print files (X, Instagram, Facebook crop to a circle, so the mark sits well inside).
await mkdir("public/brand", { recursive: true });
const variants = {
  "unwired-brain-avatar-black": markSvg({ color: PAPER, bg: INK, pad: 0.3 }),
  "unwired-brain-avatar-white": markSvg({ color: INK, bg: "#ffffff", pad: 0.3 }),
  "unwired-brain-mark-black": markSvg({ color: INK }),
  "unwired-brain-mark-white": markSvg({ color: "#ffffff" }),
};
for (const [name, svg] of Object.entries(variants)) {
  await writeFile(`public/brand/${name}.svg`, svg + "\n");
  await sharp(Buffer.from(svg), { density: 1200 }).resize(2048, 2048).png().toFile(`public/brand/${name}.png`);
}
console.log("brand assets written");
