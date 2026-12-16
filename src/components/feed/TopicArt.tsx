import type { TopicId } from "@/lib/types";
import { artVariant } from "@/lib/pictures";

/**
 * Our own artwork for a story card when there's no suitable stock photo: the topic's colour, its line icon and one of
 * six patterns, picked from the story id so a story always gets the same picture and neighbours usually differ.
 * Decorative (the card's headline says what it is about).
 */

// Fixed colours (it's a picture, so the same in light and dark mode), dark enough for white lines.
const HUE: Record<TopicId, string> = {
  uk: "#1864ab",
  politics: "#a61e4d",
  world: "#3d5a80",
  markets: "#985b00",
  ai: "#3b5bdb",
  apps: "#0b7285",
  science: "#2c764b",
  health: "#4d7c0f",
  sport: "#c2410c",
  entertainment: "#5f3dc4",
  music: "#9c36b5",
};

// 24×24 line icons.
const ICON: Record<TopicId, React.ReactNode> = {
  uk: <path d="M3 5h18v14H3zM3 5l18 14M21 5L3 19M12 5v14M3 12h18" />,
  politics: <path d="M3 21h18M4 10h16M12 3l8 5H4zM6 10v8M10 10v8M14 10v8M18 10v8" />,
  world: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3.2 3.2 3.2 14.8 0 18M12 3c-3.2 3.2-3.2 14.8 0 18" />
    </>
  ),
  markets: <path d="M3 20h18M5 16l4-5 4 3 6-8M15 6h4v4" />,
  ai: <path d="M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4" />,
  apps: <path d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2" />,
  science: (
    <>
      <circle cx="12" cy="12" r="1.6" />
      <ellipse cx="12" cy="12" rx="9" ry="3.6" />
      <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" />
    </>
  ),
  health: <path d="M3 12h4l2-4 3 8 2-4h7" />,
  sport: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4zM12 3v4.5M16 10.4l4.3-1.4M14.5 15.1l2.7 3.7M9.5 15.1l-2.7 3.7M8 10.4L3.7 9" />
    </>
  ),
  entertainment: <path d="M4 10h16v10H4zM4 10l1.6-5.4 14.6 0L20 10M9 4.6L7.6 10M14 4.6L12.6 10" />,
  music: <path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />,
};

function pattern(v: number, uid: string) {
  const s = { stroke: "#fff", strokeOpacity: 0.14, fill: "none", strokeWidth: 1.5 };
  switch (v) {
    case 0: // ripples from the corner
      return [40, 80, 120, 160, 200, 240, 280].map((r) => <circle key={r} cx="300" cy="170" r={r} {...s} />);
    case 1: // diagonal lines
      return Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${i * 30 - 120} 180L${i * 30 + 60} 0`} {...s} />);
    case 2: // dot grid (a repeating pattern, so it's one small element instead of 144 dots)
      return (
        <>
          <pattern id={`${uid}-dots`} width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="1.8" fill="#fff" fillOpacity="0.16" />
          </pattern>
          <rect width="320" height="180" fill={`url(#${uid}-dots)`} />
        </>
      );
    case 3: // waves
      return [40, 70, 100, 130, 160].map((y) => <path key={y} d={`M0 ${y}Q40 ${y - 22} 80 ${y}T160 ${y}T240 ${y}T320 ${y}`} {...s} />);
    case 4: // offset rings
      return [
        [70, 60, 90],
        [250, 130, 110],
        [170, 20, 60],
      ].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} {...s} strokeWidth={14} strokeOpacity={0.06} />);
    default: // rising bars
      return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={20 + i * 38} y={180 - (30 + ((i * 37) % 110))} width="22" height="200" rx="4" fill="#fff" fillOpacity="0.07" />);
  }
}

export function TopicArt({ id, topic, label, className = "" }: { id: string; topic: TopicId; label: string; className?: string }) {
  const v = artVariant(id);
  const hue = HUE[topic] ?? HUE.world;
  const right = v % 2 === 0;
  const gid = `g-${id.replace(/[^A-Za-z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 320 180" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={hue} />
          <stop offset="1" stopColor="#0a0b0b" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={hue} />
      <rect width="320" height="180" fill={`url(#${gid})`} />
      {pattern(v, gid)}
      <g transform={`translate(${right ? 196 : 36} 44) scale(${v > 2 ? 4 : 3.6})`} fill="none" stroke="#fff" strokeOpacity="0.92" strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round">
        {ICON[topic] ?? ICON.world}
      </g>
      <text x={right ? 20 : 300} y="164" textAnchor={right ? "start" : "end"} fill="#fff" fillOpacity="0.85" fontFamily="ui-monospace, Menlo, monospace" fontSize="10" letterSpacing="1.5">
        {label.toUpperCase()}
      </text>
    </svg>
  );
}
