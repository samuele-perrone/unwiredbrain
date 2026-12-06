"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordShare } from "../../actions";
import { ACCOUNTS, facebookShareUrl, instagramCaption, xShareUrl, type SharePlatform } from "@/lib/share";
import { trimForX, xLength } from "@/lib/xlen";

export interface PastShare {
  platform: SharePlatform;
  url?: string;
  ago: string;
}

interface Props {
  postId: string;
  takeUrl: string;
  cardUrl: string;
  headline: string;
  comment: string;
  source: string;
  past: PastShare[];
  /** The next story picked on the News list, when Sam is writing several in a row. */
  next?: { href: string; left: number };
}

const noSubscribe = () => () => {};
const canShareImages = () => !!navigator.canShare?.({ files: [new File([""], "card.jpg", { type: "image/jpeg" })] });

/**
 * After posting to unwiredbrain.com: share the take on Unwired Brain's X, Facebook and Instagram by hand.
 * Each button opens the platform with the text or card ready; "Mark as shared" keeps track.
 */
export function ChannelShare({ postId, takeUrl, cardUrl, headline, comment, source, past, next }: Props) {
  const [x, setX] = useState(trimForX(comment, 255));
  const [fb, setFb] = useState(comment);
  const [ig, setIg] = useState(instagramCaption(comment, headline, source));
  const [copied, setCopied] = useState<SharePlatform | null>(null);
  // The phone's share sheet can hand the card straight to the Instagram app (false while rendering on the server).
  const canShareFiles = useSyncExternalStore(noSubscribe, canShareImages, () => false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const xFull = `${x.trim()}\n\n${takeUrl}`;
  const xTooLong = xLength(xFull) > 280;
  const shared = (p: SharePlatform) => past.find((s) => s.platform === p);

  const copy = async (p: SharePlatform, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(p);
      setTimeout(() => setCopied((c) => (c === p ? null : c)), 2500);
    } catch {
      setNote("Couldn't copy automatically. Select the text and copy it.");
    }
  };

  const shareCard = async () => {
    try {
      const blob = await (await fetch(`${cardUrl}?type=jpg`)).blob();
      const file = new File([blob], "unwired-brain.jpg", { type: "image/jpeg" });
      await navigator.clipboard?.writeText(ig).catch(() => {});
      await navigator.share({ files: [file], text: ig });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Sharing the card didn't work. Save it below and post it from the Instagram app.");
    }
  };

  const mark = (p: SharePlatform, text: string) =>
    start(async () => {
      const r = await recordShare(postId, p, text);
      if (!r.ok) setNote(r.error);
      router.refresh();
    });

  const done = (p: SharePlatform, text: string) => {
    const s = shared(p);
    return s ? (
      <span className="font-mono text-xs text-ok">✓ shared {s.ago}</span>
    ) : (
      <button className="btn btn-ghost !py-1.5 text-sm" disabled={pending} onClick={() => mark(p, text)}>
        Mark as shared
      </button>
    );
  };

  const head = (p: SharePlatform) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display font-semibold">
        {ACCOUNTS[p].label}{" "}
        <a href={ACCOUNTS[p].profile} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-normal text-ink3 underline">
          {ACCOUNTS[p].handle} ↗
        </a>
      </h3>
      {done(p, p === "x" ? xFull : p === "facebook" ? fb : ig)}
    </div>
  );

  return (
    <section id="share" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg font-semibold">Share it on your accounts</h2>
        <p className="text-sm text-ink2">
          It&apos;s live on{" "}
          <a href={takeUrl} target="_blank" rel="noopener noreferrer" className="underline">
            unwiredbrain.com
          </a>
          . Each button opens the app with your post ready: make sure you&apos;re posting as Unwired Brain, then tap Post.
        </p>
      </div>

      {/* X */}
      <div className="flex flex-col gap-2">
        {head("x")}
        <textarea aria-label="X post" className="field min-h-20 text-sm" value={x} onChange={(e) => setX(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <a className={`btn btn-red ${xTooLong ? "pointer-events-none opacity-50" : ""}`} href={xShareUrl(x, takeUrl)} target="_blank" rel="noopener noreferrer" aria-disabled={xTooLong}>
            Post on X
          </a>
          <span className={`font-mono text-xs ${xTooLong ? "text-take" : "text-ink3"}`}>{xLength(xFull)}/280 incl. link</span>
        </div>
      </div>

      {/* Facebook */}
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        {head("facebook")}
        <textarea aria-label="Facebook post" className="field min-h-20 text-sm" value={fb} onChange={(e) => setFb(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={() => copy("facebook", fb)}>{copied === "facebook" ? "✓ Copied" : "Copy text"}</button>
          <a className="btn btn-red" href={facebookShareUrl(takeUrl)} target="_blank" rel="noopener noreferrer" onClick={() => copy("facebook", fb)}>
            Share on Facebook
          </a>
        </div>
        <p className="text-xs text-ink3">Facebook opens with your take&apos;s card attached. The text is copied: paste it above the link, and post to the Unwired Brain page.</p>
      </div>

      {/* Instagram */}
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        {head("instagram")}
        <div className="grid grid-cols-[96px_1fr] gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cardUrl} alt="Square share card for Instagram" className="aspect-square w-24 rounded-lg border border-line object-cover" />
          <textarea aria-label="Instagram caption" className="field min-h-24 text-sm" value={ig} onChange={(e) => setIg(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={() => copy("instagram", ig)}>{copied === "instagram" ? "✓ Copied" : "Copy caption"}</button>
          {canShareFiles ? (
            <button className="btn btn-red" onClick={shareCard}>Share card to Instagram</button>
          ) : (
            <a className="btn btn-red" href={`${cardUrl}?type=jpg`} download="unwired-brain.jpg">Save card</a>
          )}
        </div>
        <p className="text-xs text-ink3">
          {canShareFiles
            ? "Your phone's share sheet opens with the card: pick Instagram. The caption is copied, so paste it there."
            : "Instagram has no web share link: save the card, copy the caption, and post both from the Instagram app."}
        </p>
      </div>

      {note && <p className="text-sm text-take" role="status">{note}</p>}

      {next && (
        <Link href={next.href} className="btn w-full !py-3">
          Next story ({next.left} left) →
        </Link>
      )}
    </section>
  );
}
