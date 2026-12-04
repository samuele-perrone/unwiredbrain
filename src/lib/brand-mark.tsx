import { MARK_DOT, MARK_PATHS, MARK_STROKE, MARK_VIEWBOX } from "./brand-mark-svg";

export { MARK_DOT, MARK_PATHS, MARK_STROKE, MARK_VIEWBOX, markSvg } from "./brand-mark-svg";

/** Works in the DOM and in next/og ImageResponse (plain svg, no CSS). */
export function BrainMark({ size, color = "currentColor", className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} width={size} height={size} className={className} aria-hidden="true">
      {MARK_PATHS.map((d) => (
        <path key={d} d={d} fill="none" stroke={color} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <circle cx={MARK_DOT.cx} cy={MARK_DOT.cy} r={MARK_DOT.r} fill={color} />
    </svg>
  );
}
