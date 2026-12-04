import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MARK_PATHS, MARK_VIEWBOX, markSvg } from "@/lib/brand-mark-svg";

describe("brain mark", () => {
  it("has a square viewBox so it never stretches", () => {
    const [, , w, h] = MARK_VIEWBOX.split(" ").map(Number);
    expect(w).toBe(h);
  });
  it("builds a standalone SVG with every stroke and the plug dot", () => {
    const svg = markSvg({ color: "#000" });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    for (const d of MARK_PATHS) expect(svg).toContain(d);
    expect(svg).toContain('<circle cx="220" cy="144" r="18" fill="#000"/>');
  });
  it("pads a square or round background evenly around the mark", () => {
    const sq = markSvg({ color: "#fff", bg: "#000", pad: 0.25 });
    expect(sq).toMatch(/viewBox="-43 -55 402 402"/);
    expect(sq).toContain('<rect x="-43" y="-55" width="402" height="402" fill="#000"/>');
    expect(markSvg({ color: "#fff", bg: "#000", shape: "circle", pad: 0.25 })).toContain('<circle cx="158" cy="146" r="201" fill="#000"/>');
  });
  it("lets small sizes use a heavier stroke", () => {
    expect(markSvg({ color: "#000", stroke: 20 })).toContain('stroke-width="20"');
  });
  it("the favicon is the brain mark and inverts in dark tabs", () => {
    const icon = readFileSync("src/app/icon.svg", "utf8");
    for (const d of MARK_PATHS) expect(icon).toContain(d);
    expect(icon).toContain("prefers-color-scheme: dark");
  });
});
