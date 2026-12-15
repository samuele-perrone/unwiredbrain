import type { FeedItem, Leader } from "@/lib/feed";
import { topicById } from "@/lib/topics";
import { Icon } from "./icons";

const hrefProps = (i: FeedItem) => (i.kind === "take" ? { href: i.url } : { href: i.url, target: "_blank", rel: "noopener noreferrer" });

/** "Most read": the leaderboard. A numbered list in the side column, a swipeable row on phones and tablets. */
export function Trending({ leaders, title, layout }: { leaders: Leader<FeedItem>[]; title: string; layout: "column" | "row" }) {
  if (!leaders.length) return null;
  const id = `trending-${layout}`;
  const stat = (l: Leader<FeedItem>) =>
    // View counts are still used for the order but not shown (Sam, 2026-12-15).
    l.clicks ? `${l.clicks} ${l.clicks === 1 ? "read" : "reads"}` : l.item.coverage ? `${l.item.coverage + 1} outlets` : "";

  if (layout === "row")
    return (
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <h2 id={id} className="flex items-center gap-1.5 font-display font-semibold text-base">
          <Icon name="fire" className="h-4 w-4 text-take" /> {title}
        </h2>
        <ol className="no-scrollbar -mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
          {leaders.map((l, i) => (
            <li key={l.item.id} className="snap-start shrink-0 w-[15rem]">
              <a {...hrefProps(l.item)} data-out={l.item.id} className="h-full flex gap-3 rounded-2xl border border-line bg-paper p-3 hover:border-ink3">
                <span className="font-display text-3xl font-bold leading-none text-ink3 tabular-nums" aria-hidden="true">{i + 1}</span>
                <span className="min-w-0 flex flex-col gap-1">
                  <span className="font-display text-sm font-semibold leading-snug line-clamp-3">{l.item.title}</span>
                  <span className="text-xs text-ink3">{l.item.kind === "take" ? "Unwired Brain" : l.item.source}{stat(l) && ` · ${stat(l)}`}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>
    );

  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-1">
      <h2 id={id} className="flex items-center gap-1.5 font-display font-semibold text-lg mb-1">
        <Icon name="fire" className="h-5 w-5 text-take" /> {title}
      </h2>
      <ol className="flex flex-col">
        {leaders.map((l, i) => (
          <li key={l.item.id} className="border-t border-line first:border-t-0">
            <a {...hrefProps(l.item)} data-out={l.item.id} className="flex gap-3 py-3 group">
              <span className="font-display text-2xl font-bold leading-none w-6 text-ink3 tabular-nums" aria-hidden="true">{i + 1}</span>
              <span className="min-w-0 flex flex-col gap-1">
                <span className="text-xs font-display font-medium" style={{ color: topicById(l.item.topic).color }}>{topicById(l.item.topic).label}</span>
                <span className="font-display text-[0.95rem] font-semibold leading-snug group-hover:underline line-clamp-3">{l.item.title}</span>
                <span className="text-xs text-ink3">{l.item.kind === "take" ? "Unwired Brain" : l.item.source}{stat(l) && ` · ${stat(l)}`}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
