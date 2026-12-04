import { Logo } from "./Logo";

/**
 * Article image hot-linked from the publisher (no-referrer, lazy). Without one, a branded tile:
 * the brain mark on ink with the source name, tinted with the topic colour.
 */
export function StoryImage({
  src,
  source,
  color = "var(--ink-3)",
  className = "",
  rounded = "rounded-xl",
  priority = false,
}: {
  src?: string;
  source: string;
  color?: string;
  className?: string;
  rounded?: string;
  priority?: boolean;
}) {
  if (src) {
    return (
      <div className={`relative overflow-hidden bg-wash ${rounded} ${className}`}>
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      className={`relative overflow-hidden ${rounded} ${className} flex items-end justify-between p-3 text-[#f2f2ef]`}
      style={{ background: `linear-gradient(135deg, #0a0b0b 55%, color-mix(in srgb, ${color} 55%, #0a0b0b))` }}
      aria-hidden="true"
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.08em] opacity-70">{source}</span>
      <Logo className="w-8 h-8 opacity-90" />
    </div>
  );
}
