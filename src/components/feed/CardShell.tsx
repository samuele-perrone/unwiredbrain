"use client";

import { useState, useTransition, type ReactNode } from "react";
import { reactTo, type ReactState } from "@/app/actions";
import { ShareMenu } from "@/components/ShareMenu";
import { Icon } from "./icons";
import { track } from "@/lib/track";
import { rememberReaction, rememberedReaction } from "./reactions-store";

interface Props {
  id: string;
  title: string;
  /** Address to share: the original article, or the take on unwiredbrain.com. */
  shareUrl: string;
  initial: ReactState;
  likes: number;
  /** "Related to a story you starred" and similar. */
  reason?: string;
  take?: boolean;
  /** Takes: Sam's comment, used in the share text. */
  comment?: string;
  children: ReactNode;
}

/**
 * A feed card with its like / dislike / star / share bar. Taps update the buttons at once (then save in the
 * background). Nothing moves or disappears: only stars shape the feed, and only from the next news fetch.
 */
export function CardShell({ id, title, shareUrl, initial, likes, reason, take = false, comment = "", children }: Props) {
  const [state, setStateRaw] = useState<ReactState>(() => rememberedReaction(id) ?? initial);
  const setState = (s: ReactState) => {
    rememberReaction(id, s);
    setStateRaw(s);
  };
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const likeCount = likes - (initial.vote === 1 ? 1 : 0) + (state.vote === 1 ? 1 : 0);

  const send = (change: { vote?: ReactState["vote"]; starred?: boolean }) => {
    const before = state;
    setState({ ...state, ...change });
    setError("");
    track(change.starred !== undefined ? (change.starred ? "star" : "unstar") : change.vote === 1 ? "like" : change.vote === -1 ? "dislike" : "unreact", { item_id: id });
    start(async () => {
      try {
        setState(await reactTo(id, change));
      } catch {
        setState(before);
        setError("Couldn't save that. Check your connection and try again.");
      }
    });
  };

  return (
    <article
      data-item={id}
      aria-label={title}
      className={`rounded-2xl border bg-paper ${take ? "border-take/50 shadow-[inset_4px_0_0_var(--take)]" : "border-line"}`}
    >
      {reason && (
        <p className="px-4 pt-3 -mb-1 flex items-center gap-1.5 text-xs font-display font-medium text-ink3">
          <Icon name="star" filled className="h-3.5 w-3.5 text-[var(--warn)]" /> {reason}
        </p>
      )}
      {children}
      <div className="flex items-center gap-2 px-3 pb-3 pt-1 flex-wrap">
        <button
          type="button"
          aria-pressed={state.vote === 1}
          onClick={() => send({ vote: state.vote === 1 ? 0 : 1 })}
          className={`press ${state.vote === 1 ? "press-on-like" : ""}`}
        >
          <Icon name="heart" filled={state.vote === 1} />
          <span className="sr-only">Like</span>
          {likeCount > 0 && <span className="tabular-nums">{likeCount}</span>}
        </button>
        <button
          type="button"
          aria-pressed={state.vote === -1}
          aria-label="Dislike"
          onClick={() => send({ vote: state.vote === -1 ? 0 : -1 })}
          className={`press ${state.vote === -1 ? "press-on-dislike" : ""}`}
        >
          <Icon name="dislike" filled={state.vote === -1} />
        </button>
        <button
          type="button"
          aria-pressed={state.starred}
          aria-label={state.starred ? "Starred" : "Star"}
          onClick={() => send({ starred: !state.starred })}
          className={`press ${state.starred ? "press-on-star" : ""}`}
        >
          <Icon name="star" filled={state.starred} />
          <span className="text-sm">{state.starred ? "Starred" : "Star"}</span>
        </button>
        <span className="ml-auto">
          <ShareMenu url={shareUrl} headline={title} comment={comment} />
        </span>
      </div>
      {error && <p role="alert" className="px-4 pb-3 text-sm text-take">{error}</p>}
    </article>
  );
}
