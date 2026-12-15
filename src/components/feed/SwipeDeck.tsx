"use client";

import { useRef, useState, useTransition } from "react";
import { finishOnboarding, reactTo } from "@/app/actions";
import { StoryImage } from "@/components/StoryImage";
import { Icon } from "./icons";

export interface DeckCard {
  id: string;
  title: string;
  summary: string;
  source: string;
  topic: string;
  color: string;
  image?: string;
  url: string;
}

const THRESHOLD = 110;

/**
 * First visit: a stack of today's top stories to swipe (or tap ✕ / ★ / ♥, or press ← / →). Swipes are saved as
 * likes / dislikes; ★ stars a story, and stars shape the For you feed from the next news fetch.
 */
export function SwipeDeck({ cards }: { cards: DeckCard[] }) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<null | "left" | "right">(null);
  const [said, setSaid] = useState("");
  const [liked, setLiked] = useState(0);
  const [finishing, startFinish] = useTransition();
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  const finish = () => startFinish(() => finishOnboarding());
  const card = cards[index];
  const done = index >= cards.length;

  const decide = (dir: "left" | "right", star = false) => {
    if (!card || leaving) return;
    setLeaving(dir);
    setSaid(`${dir === "right" ? (star ? "Starred" : "Liked") : "Not for me"}: ${card.title}`);
    if (dir === "right") setLiked((n) => n + 1);
    void reactTo(card.id, star ? { vote: 1, starred: true } : { vote: dir === "right" ? 1 : -1 }).catch(() => {});
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      setIndex((i) => i + 1);
      setLeaving(null);
      setDrag({ x: 0, y: 0, active: false });
    }, reduce ? 0 : 260);
  };

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("a,button")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag({ x: e.clientX - start.current.x, y: (e.clientY - start.current.y) * 0.3, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (Math.abs(drag.x) > THRESHOLD) decide(drag.x > 0 ? "right" : "left");
    else setDrag({ x: 0, y: 0, active: false });
  };

  const x = leaving ? (leaving === "right" ? 600 : -600) : drag.x;
  const lean = Math.max(-1, Math.min(1, x / THRESHOLD));

  return (
    <section
      aria-labelledby="deck-title"
      className="rounded-3xl border border-line bg-wash p-4 md:p-5 flex flex-col gap-4"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") decide("right");
        if (e.key === "ArrowLeft") decide("left");
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="deck-title" className="font-display text-xl font-semibold">New here? Swipe through the top stories</h2>
          <p className="text-sm text-ink2">Swipe right (or ♥) to like, left (or ✕) to pass, or ← → keys. Tap ★ on the ones you want more of: your feed follows your stars from the next news update.</p>
        </div>
        {!done && (
          <button type="button" onClick={finish} disabled={finishing} className="text-sm text-ink2 underline underline-offset-4 hover:text-ink shrink-0">
            Skip
          </button>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">{said}</p>

      {done ? (
        <div className="rounded-2xl bg-paper border border-line p-6 text-center flex flex-col items-center gap-3">
          <p className="font-display text-lg font-semibold">{liked ? `Nice: ${liked} liked.` : "All done."} Star stories any time to shape your feed.</p>
          <button type="button" onClick={finish} disabled={finishing} className="press press-primary">
            {finishing ? "Loading…" : "Show my feed"}
          </button>
        </div>
      ) : (
        <>
          <div className="relative mx-auto w-full max-w-sm h-[31rem] select-none">
            {cards.slice(index, index + 3).reverse().map((c, i, shown) => {
              const depth = shown.length - 1 - i; // 0 = top card
              const top = depth === 0;
              return (
                <div
                  key={c.id}
                  aria-hidden={!top}
                  className={`absolute inset-0 rounded-2xl border border-line bg-paper shadow-[0_18px_40px_-24px_rgba(0,0,0,.5)] overflow-hidden flex flex-col ${top ? "cursor-grab active:cursor-grabbing" : ""}`}
                  style={{
                    transform: top
                      ? `translate(${x}px, ${drag.y}px) rotate(${x / 18}deg)`
                      : `translateY(${depth * 12}px) scale(${1 - depth * 0.05})`,
                    transition: drag.active && !leaving ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1)",
                    touchAction: "pan-y",
                    zIndex: 10 - depth,
                  }}
                  {...(top ? { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp } : {})}
                >
                  <div className="relative">
                    <StoryImage src={c.image} source={c.source} color={c.color} className="aspect-[16/9] w-full" rounded="rounded-none" priority={top} />
                    {top && (
                      <>
                        <span className="absolute left-3 top-3 rotate-[-12deg] rounded-lg border-4 border-[var(--ok)] bg-paper/90 px-2 font-display text-2xl font-bold text-[var(--ok)]" style={{ opacity: Math.max(0, lean) }} aria-hidden="true">LIKE</span>
                        <span className="absolute right-3 top-3 rotate-[12deg] rounded-lg border-4 border-take bg-paper/90 px-2 font-display text-2xl font-bold text-take" style={{ opacity: Math.max(0, -lean) }} aria-hidden="true">NOPE</span>
                      </>
                    )}
                  </div>
                  <div className="p-4 flex flex-col gap-2 flex-1 min-h-0 overflow-hidden">
                    <p className="text-xs font-display font-semibold" style={{ color: c.color }}>{c.topic} · <span className="text-ink3">{c.source}</span></p>
                    <h3 className="font-display text-lg font-semibold leading-snug line-clamp-3">{c.title}</h3>
                    {c.summary && <p className="text-sm text-ink2 line-clamp-2">{c.summary}</p>}
                    {top && (
                      <a href={c.url} target="_blank" rel="noopener noreferrer" data-out={c.id} className="mt-auto inline-flex items-center gap-1 text-sm text-ink3 hover:text-ink">
                        Read on {c.source} <Icon name="out" className="h-3.5 w-3.5" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-5">
            <button type="button" onClick={() => decide("left")} aria-label={`Not for me: ${card.title}`} className="press press-round press-nope">
              <Icon name="x" className="h-7 w-7" />
            </button>
            <button type="button" onClick={() => decide("right", true)} aria-label={`Star: ${card.title}`} className="press press-round press-round-sm press-starbtn">
              <Icon name="star" className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => decide("right")} aria-label={`Like: ${card.title}`} className="press press-round press-like">
              <Icon name="heart" className="h-7 w-7" />
            </button>
          </div>
          <p className="text-center text-xs text-ink3 tabular-nums">
            {index + 1} of {cards.length}
          </p>
        </>
      )}
    </section>
  );
}
