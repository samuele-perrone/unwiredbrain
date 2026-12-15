import Link from "next/link";
import type { FeedItem } from "@/lib/feed";
import type { ReactState } from "@/app/actions";
import { topicById } from "@/lib/topics";
import { timeAgo } from "@/lib/time";
import { StoryImage } from "@/components/StoryImage";
import { Logo } from "@/components/Logo";
import { CardShell } from "./CardShell";
import { Icon } from "./icons";
import { publicImage } from "@/lib/rights";
import { TopicArt } from "./TopicArt";

/** Round outlet badge with its initials, tinted with the topic colour (no third-party logos to load). */
export function SourceBadge({ source, color, take = false }: { source: string; color: string; take?: boolean }) {
  if (take)
    return (
      <span className="h-10 w-10 shrink-0 rounded-full bg-ink text-paper grid place-items-center" aria-hidden="true">
        <Logo className="w-6 h-6" />
      </span>
    );
  const initials = source.replace(/^The /, "").split(/[\s.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return (
    <span
      className="h-10 w-10 shrink-0 rounded-full grid place-items-center font-display font-semibold text-sm text-white"
      style={{ background: `color-mix(in srgb, ${color} 55%, #000)` }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function FeedCard({ item, state, likes, reason, siteUrl, priority = false }: { item: FeedItem; state: ReactState; likes: number; reason?: string; siteUrl: string; priority?: boolean }) {
  const topic = topicById(item.topic);
  const take = item.kind === "take";
  const image = publicImage(item.image);
    // News opens the publisher's site in a new tab; takes open their page here.
  const linkProps = take ? {} : { target: "_blank", rel: "noopener noreferrer", "data-out": item.id };
  const anchor = (className: string, children: React.ReactNode, hidden = false) =>
    take ? (
      <Link href={item.url} className={className} data-out={item.id} {...(hidden ? { tabIndex: -1, "aria-hidden": true } : {})}>
        {children}
      </Link>
    ) : (
      <a href={item.url} className={className} {...linkProps} {...(hidden ? { tabIndex: -1, "aria-hidden": true } : {})}>
        {children}
      </a>
    );

  return (
    <CardShell id={item.id} title={item.title} shareUrl={take ? `${siteUrl}${item.url}` : item.url} initial={state} likes={likes} reason={reason} take={take} comment={item.comment}>
      <div className="flex items-start gap-3 px-4 pt-4">
        <SourceBadge source={item.source} color={topic.color} take={take} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-sm leading-tight">
            <span className="font-display font-semibold text-ink">{take ? "Unwired Brain" : item.source}</span>
            {take && <span className="rounded-full bg-take px-2 py-0.5 text-[11px] font-display font-semibold text-[var(--on-take)]">Take</span>}
            <span className="text-ink3">
              · <time dateTime={item.publishedAt}>{timeAgo(item.publishedAt)}</time>
            </span>
          </p>
          <p className="mt-0.5 text-xs font-display font-medium" style={{ color: topic.color }}>
            {topic.label}
            {item.coverage > 0 && <span className="text-ink3"> · {item.coverage + 1} outlets covering</span>}
          </p>
        </div>
      </div>

      <div className="px-4 pt-3 flex flex-col gap-2">
        {take && item.comment && <p className="font-display text-lg leading-snug text-take">“{item.comment}”</p>}
        <h3 className="font-display text-lg md:text-xl font-semibold leading-snug text-balance">
          {anchor(
            "hover:underline",
            <>
              {item.title}
              {!take && <span className="sr-only"> (opens {item.source} in a new tab)</span>}
            </>,
          )}
        </h3>
        {item.summary && !take && <p className="text-ink2 text-[0.95rem] leading-relaxed line-clamp-3">{item.summary}</p>}
      </div>

      <div className="px-4 pt-3 pb-2">
        {/* Picture: a licensed publisher photo (only if allowed, lib/rights.ts), else a free stock photo, else our topic artwork. */}
        {image ? (
          anchor("block mb-1", <StoryImage src={image} source={item.source} color={topic.color} className="aspect-[16/9] w-full" rounded="rounded-xl" priority={priority} />, true)
        ) : item.photo ? (
          <figure className="mb-1">
            {anchor("block", <StoryImage src={item.photo.src} source={item.source} color={topic.color} className="aspect-[16/9] w-full" rounded="rounded-xl" priority={priority} fit={item.photo.fit} focus={item.photo.focus} />, true)}
            <figcaption className="mt-1 text-[11px] text-ink3 truncate">
              {item.photo.from === "wikimedia" ? (
                <>
                  {item.photo.fit === "contain" ? "Logo" : "Photo"}:{" "}
                  <a href={item.photo.page} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                    {item.photo.by}, {item.photo.license}, via Wikimedia Commons
                  </a>
                </>
              ) : (
                <>
                  Photo:{" "}
                  <a href={item.photo.page} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                    {item.photo.by}, {item.photo.license}
                  </a>
                </>
              )}
            </figcaption>
          </figure>
        ) : (
          anchor("block mb-1 overflow-hidden rounded-xl", <TopicArt id={item.id} topic={item.topic} label={topic.label} className="block aspect-[16/9] w-full" />, true)
        )}
        {take && item.sourceUrl ? (
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" data-out={item.id} className="mt-2 inline-flex items-center gap-1 text-sm text-ink3 hover:text-ink">
            Original story{item.source ? ` on ${item.source}` : ""} <Icon name="out" className="h-3.5 w-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : !take ? (
          <a href={item.url} {...linkProps} className="mt-2 inline-flex items-center gap-1 text-sm text-ink3 hover:text-ink">
            Read on {item.source} <Icon name="out" className="h-3.5 w-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : null}
      </div>
    </CardShell>
  );
}
