"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { attachArticle, cleanAction, draftAction, publishAction, recordManualX } from "../../actions";
import { fitForX, intentUrl, tweetIdFromUrl, xLength } from "@/lib/xlen";
import type { CleanResult, Drafts, StoryStatus } from "@/lib/types";

interface Props {
  story: { id: string; comment: string; clean?: CleanResult; drafts?: Drafts; quoteUrl: string; status: StoryStatus; url: string };
  needsArticle: boolean;
  ai: boolean;
  xConnected: boolean;
  xUser?: string;
  siteBase: string;
}

/** A datetime-local value that parses and lies in the future. */
function isFutureLocal(v: string): boolean {
  const t = Date.parse(v);
  return Boolean(v) && !isNaN(t) && t > Date.now();
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function wordDiff(a: string, b: string) {
  const A = a.split(/(\s+)/).filter(Boolean);
  const B = b.split(/(\s+)/).filter(Boolean);
  const n = A.length, m = B.length;
  const d = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = A[i] === B[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  let out = "", i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { out += esc(A[i]); i++; j++; }
    else if (j < m && (i >= n || d[i][j + 1] >= d[i + 1][j])) { out += `<ins>${esc(B[j])}</ins>`; j++; }
    else { out += `<del>${esc(A[i])}</del>`; i++; }
  }
  return out.replace(/<\/ins><ins>/g, "").replace(/<\/del><del>/g, "");
}

export function Editor({ story, needsArticle, ai, xConnected, xUser, siteBase }: Props) {
  const [comment, setComment] = useState(story.comment);
  const [clean, setClean] = useState<CleanResult | null>(null);
  const [cleanBase, setCleanBase] = useState("");
  const [quoteUrl, setQuoteUrl] = useState(story.quoteUrl);
  const [xText, setXText] = useState(story.drafts?.x ?? "");
  const [headline, setHeadline] = useState(story.drafts?.siteHeadline ?? "");
  const [body, setBody] = useState(story.drafts?.siteBody ?? "");
  const [toX, setToX] = useState(true);
  // "app" = X's own compose screen (free). "api" = post directly (needs paid X API credits).
  const [xVia, setXVia] = useState<"app" | "api">("app");
  const [manualX, setManualX] = useState<{ full: string; text: string } | null>(null);
  // What the X post links to: the original article, or Sam's own post on the website (which links the source).
  const [linkTo, setLinkTo] = useState<"article" | "site">("article");
  // When to publish: now, or at a chosen local date/time (datetime-local value, the browser's timezone).
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const siteIsLocal = /127\.0\.0\.1|localhost/.test(siteBase);
  const [toSite, setToSite] = useState(true);
  const [articleUrl, setArticleUrl] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; links?: { label: string; href: string }[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const quoting = Boolean(tweetIdFromUrl(quoteUrl));
  // What actually goes to X: the X box, or the comment when the box is empty. Any link counts as 23.
  const xBody = (xText || comment).trim();
  const xCount = xLength(quoting ? xBody : `${xBody}\n\nhttps://x.co`);
  const xTooLong = xCount > 280;

  function run<T>(label: string, fn: () => Promise<T>) {
    setBusy(label);
    setMsg(null);
    start(async () => {
      try { await fn(); } finally { setBusy(null); }
    });
  }

  const onClean = () =>
    run("clean", async () => {
      const r = await cleanAction(story.id, comment);
      if (!r.ok) return setMsg({ kind: "err", text: r.error });
      setCleanBase(comment.trim());
      setClean(r.data);
    });

  const onDraft = () =>
    run("draft", async () => {
      const r = await draftAction(story.id, comment, quoteUrl);
      if (!r.ok) return setMsg({ kind: "err", text: r.error });
      setXText(r.data.x);
      setHeadline(r.data.siteHeadline);
      setBody(r.data.siteBody);
    });

  const onAttach = () =>
    run("attach", async () => {
      const r = await attachArticle(story.id, articleUrl);
      setMsg(r.ok ? { kind: "ok", text: `Read “${r.data.title}”. Clean and drafts will now use the full article.` } : { kind: "err", text: r.error });
      if (r.ok) setArticleUrl("");
    });

  const xFull = (link: string = story.url) => (quoting ? `${(xText || comment).trim()} ${quoteUrl.trim()}` : `${(xText || comment).trim()}\n\n${link}`);
  const shareFromSite = toX && toSite && linkTo === "site" && !quoting;

  const scheduleIso = () => (when === "later" && at ? new Date(at).toISOString() : undefined);
  const scheduleInvalid = when === "later" && (!isFutureLocal(at) || !toSite || (toX && xVia === "api"));

  const onPublish = () => {
    const publishAt = scheduleIso();
    if (publishAt) return onSchedule(publishAt);
    const viaApp = toX && xVia === "app";
    // Open X's compose screen right away, inside the tap, so phones don't block it.
    // When sharing the website post, X opens afterwards from a "Share on X" button, once the post exists.
    if (viaApp && !shareFromSite) window.open(intentUrl(xFull()), "_blank", "noopener");
    run("publish", async () => {
      const apiX = toX && xVia === "api" && !shareFromSite;
      let siteUrl: string | undefined;
      let cardUrl: string | undefined;
      let xUrl: string | undefined;
      let xError: string | undefined;
      if (toSite || apiX) {
        const r = await publishAction(story.id, { comment, xText: xText || comment, siteHeadline: headline, siteBody: body, quoteUrl, toX: apiX, toSite });
        if (!r.ok) return setMsg({ kind: "err", text: r.error });
        ({ siteUrl, cardUrl, xUrl, xError } = r.data);
      }
      if (shareFromSite && siteUrl) setManualX({ full: xFull(`${siteBase}${siteUrl}`), text: xText || comment });
      else if (viaApp) setManualX({ full: xFull(), text: xText || comment });
      const links = [
        xUrl && { label: "View on X ↗", href: xUrl },
        siteUrl && { label: "View on your site ↗", href: siteUrl },
        siteUrl && { label: "Share to Facebook / Instagram →", href: `/studio/posted/${siteUrl.replace("/takes/", "")}#share` },
        cardUrl && { label: "Share card (square) ↗", href: cardUrl },
      ].filter(Boolean) as { label: string; href: string }[];
      const parts = [
        siteUrl && "Posted to your website.",
        xUrl && "Posted to X.",
        shareFromSite ? "Now share it on X below." : viaApp && "X opened with your post ready. Tap Post there.",
      ].filter(Boolean);
      setMsg({ kind: xError ? "err" : "ok", text: [parts.join(" "), xError].filter(Boolean).join(" "), links });
    });
  };

  const onSchedule = (publishAt: string) =>
    run("publish", async () => {
      const share = toX && xVia === "app" ? { text: xText || comment, link: quoting ? ("quote" as const) : linkTo } : undefined;
      const r = await publishAction(story.id, { comment, xText: xText || comment, siteHeadline: headline, siteBody: body, quoteUrl, toX: false, toSite: true, publishAt, xShare: share });
      if (!r.ok) return setMsg({ kind: "err", text: r.error });
      const whenText = new Date(publishAt).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      setMsg({
        kind: "ok",
        text: `Scheduled for ${whenText}. It appears on your website then.${share ? " The X post will wait in the studio under “Ready to share on X”." : ""}`,
        links: [{ label: "See it in Posted ↗", href: "/studio/posted" }],
      });
    });

  const onManualDone = () =>
    run("manual", async () => {
      if (!manualX) return;
      const r = await recordManualX(story.id, comment, manualX.text, manualX.full);
      setManualX(null);
      setMsg(r.ok ? { kind: "ok", text: "Recorded as posted on X, and saved as a voice example." } : { kind: "err", text: r.error });
    });

  return (
    <div className="flex flex-col gap-4">
      {needsArticle && (
        <div className="rounded-2xl border border-line p-3 flex flex-col gap-2">
          <label htmlFor="articleUrl" className="label">Optional · paste the original article link for better facts</label>
          <div className="flex gap-2">
            <input id="articleUrl" className="field !py-2 text-sm" placeholder="https://…" value={articleUrl} onChange={(e) => setArticleUrl(e.target.value)} inputMode="url" />
            <button className="btn btn-ghost" onClick={onAttach} disabled={!articleUrl || busy !== null}>{busy === "attach" ? "Reading…" : "Read"}</button>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-take bg-takewash p-4 flex flex-col gap-3">
        <label htmlFor="comment" className="label !text-take">Your comment</label>
        <textarea
          id="comment"
          className="field min-h-28 text-[1.05rem]"
          placeholder="Write it the way you'd say it…"
          value={comment}
          onChange={(e) => { setComment(e.target.value); setClean(null); }}
        />
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn btn-outline" onClick={onClean} disabled={!comment.trim() || busy !== null}>
            {busy === "clean" ? "Checking…" : "✦ Clean with AI"}
          </button>
          <span className="ml-auto font-mono text-xs text-ink3">{comment.length} chars</span>
        </div>

        {clean && (
          <div className="rounded-xl border border-line bg-paper p-3 flex flex-col gap-3">
            <div className="label">Grammar · suggested edits</div>
            {clean.cleaned.trim() === cleanBase ? (
              <p className="text-sm text-ink2">No grammar changes needed.</p>
            ) : (
              <p className="diff text-[1rem] leading-relaxed" dangerouslySetInnerHTML={{ __html: wordDiff(cleanBase, clean.cleaned.trim()) }} />
            )}
            {(clean.secondOpinion || clean.flags.length > 0 || clean.supportingFacts.length > 0) && (
              <div className="flex flex-col gap-2 text-sm text-ink2">
                <div className="label">Check against the article</div>
                {clean.secondOpinion && <p className="flex gap-2"><b className="font-mono text-q">?</b><span><b className="font-medium text-ink">Second opinion: </b>{clean.secondOpinion}</span></p>}
                {clean.flags.map((f) => <p key={f} className="flex gap-2"><b className="font-mono text-warn">!</b>{f}</p>)}
                {clean.supportingFacts.map((f) => <p key={f} className="flex gap-2"><b className="font-mono text-ok">✓</b>{f}</p>)}
              </div>
            )}
            <div className="flex flex-wrap gap-2 items-center">
              <button className="btn btn-red" onClick={() => { setComment(clean.cleaned); setClean(null); }}>Accept edits</button>
              <button className="btn btn-ghost" onClick={() => setClean(null)}>Keep mine</button>
              <span className="text-xs text-ink3">Wording only. Your opinion stays yours.</span>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Posts</h2>
          <button className="btn btn-ghost" onClick={onDraft} disabled={!comment.trim() || busy !== null}>
            {busy === "draft" ? "Drafting…" : ai ? "✦ Draft from my comment" : "Fill from comment"}
          </button>
        </div>
        <p className="text-sm text-ink2 -mt-2">Write these yourself or draft them from your comment, then edit. Everything you post is saved as an example of your voice.</p>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-display">
              <input type="checkbox" checked={toX} onChange={(e) => setToX(e.target.checked)} className="w-4 h-4 accent-[var(--ink)]" />
              X {xUser && <span className="font-mono text-xs text-ink3">@{xUser}</span>}
            </label>
            <span className={`font-mono text-xs ${xTooLong ? "text-take" : "text-ink3"}`}>{xCount}/280{quoting ? "" : " incl. link"}</span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono" role="radiogroup" aria-label="How to post to X">
            <button type="button" role="radio" aria-checked={xVia === "app"} onClick={() => setXVia("app")} className={`px-2.5 py-1 rounded-full border ${xVia === "app" ? "border-ink text-ink" : "border-line text-ink3"}`}>Open in X app · free</button>
            <button type="button" role="radio" aria-checked={xVia === "api"} onClick={() => setXVia("api")} className={`px-2.5 py-1 rounded-full border ${xVia === "api" ? "border-ink text-ink" : "border-line text-ink3"}`}>Post directly · needs X API credits</button>
          </div>
          {xVia === "api" && !xConnected && <p className="text-sm text-ink2">X isn&apos;t connected. <Link href="/studio/settings" className="underline">Connect it in Settings</Link>.</p>}
          <textarea className="field min-h-28" aria-label="X post" placeholder="Leave empty to use your comment" value={xText} onChange={(e) => setXText(e.target.value)} />
          {toX && xTooLong && (
            <div className="rounded-xl bg-takewash p-3 flex flex-col gap-2 text-sm">
              <p className="text-take">
                {xText ? "Your X post" : "Your comment"} is {xCount} characters with the link. X allows 280. Your website post keeps the full text.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline !py-1.5" onClick={() => setXText(fitForX(xBody, quoting ? 278 : 255))}>
                  Use the first sentences
                </button>
                {ai && (
                  <button type="button" className="btn btn-ghost !py-1.5" onClick={onDraft} disabled={busy !== null}>
                    {busy === "draft" ? "Drafting…" : "✦ Draft a short X version"}
                  </button>
                )}
              </div>
            </div>
          )}
          <input className="field !py-2 text-sm" aria-label="Original X post to quote" placeholder="Optional · link to the publisher's X post to quote it" value={quoteUrl} onChange={(e) => setQuoteUrl(e.target.value)} inputMode="url" />
          <p className="text-xs text-ink3">{quoting ? "Your post will quote the original, so the author gets credit." : "No post to quote, so the article link is added at the end."}</p>
          {!quoting && toSite && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono" role="radiogroup" aria-label="What the X post links to">
              <span className="text-ink3">Link to:</span>
              <button type="button" role="radio" aria-checked={linkTo === "article"} onClick={() => setLinkTo("article")} className={`px-2.5 py-1 rounded-full border ${linkTo === "article" ? "border-ink text-ink" : "border-line text-ink3"}`}>the article</button>
              <button type="button" role="radio" aria-checked={linkTo === "site"} onClick={() => setLinkTo("site")} className={`px-2.5 py-1 rounded-full border ${linkTo === "site" ? "border-ink text-ink" : "border-line text-ink3"}`}>my website post</button>
            </div>
          )}
          {shareFromSite && siteIsLocal && (
            <p className="text-xs text-warn">Your site only runs on this computer for now, so a link to it won&apos;t work for others until the site is online.</p>
          )}
          {!quoting && !shareFromSite && story.url.includes("news.google.com") && (
            <p className="text-xs text-warn">The link is a Google News redirect. Paste the original article link at the top for a cleaner link on X.</p>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <label className="flex items-center gap-2 font-display">
            <input type="checkbox" checked={toSite} onChange={(e) => setToSite(e.target.checked)} className="w-4 h-4 accent-[var(--ink)]" />
            Website
          </label>
          <input className="field !py-2 font-display" aria-label="Website headline" placeholder="Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          <textarea className="field min-h-20 text-sm" aria-label="Website context" placeholder="2–3 sentences of context under your comment" value={body} onChange={(e) => setBody(e.target.value)} />
        </div>

        {msg && (
          <div className={`rounded-xl p-3 text-sm ${msg.kind === "err" ? "bg-takewash text-take" : "bg-wash text-ink"}`} role="status">
            {msg.text}
            {msg.links?.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="ml-3 underline">{l.label}</a>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono" role="radiogroup" aria-label="When to publish">
            <span className="text-ink3">When:</span>
            <button type="button" role="radio" aria-checked={when === "now"} onClick={() => setWhen("now")} className={`px-2.5 py-1 rounded-full border ${when === "now" ? "border-ink text-ink" : "border-line text-ink3"}`}>Now</button>
            <button type="button" role="radio" aria-checked={when === "later"} onClick={() => setWhen("later")} className={`px-2.5 py-1 rounded-full border ${when === "later" ? "border-ink text-ink" : "border-line text-ink3"}`}>Schedule</button>
          </div>
          {when === "later" && (
            <>
              <label htmlFor="publishAt" className="sr-only">Publish at</label>
              <input id="publishAt" type="datetime-local" className="field !py-2 font-mono text-sm" value={at} onChange={(e) => setAt(e.target.value)} />
              <p className="text-xs text-ink3">
                {!toSite
                  ? "Tick Website to schedule. X is offered for sharing when the post goes live."
                  : toX && xVia === "api"
                    ? "Direct X posting can't be scheduled. Switch X to “Open in X app” to get a share reminder."
                    : toX
                      ? "Your website post goes live at this time. The X post waits in the studio under “Ready to share on X”."
                      : "Your website post goes live at this time."}
              </p>
            </>
          )}
        </div>

        {manualX && (
          <div className="rounded-xl border border-line p-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink2 flex-1 min-w-48">{shareFromSite ? "Share your website post on X:" : "Did you post it on X?"}</span>
            <button className={shareFromSite ? "btn btn-red" : "btn btn-ghost"} onClick={() => window.open(intentUrl(manualX.full), "_blank", "noopener")}>{shareFromSite ? "Share on X" : "Open X again"}</button>
            <button className="btn" onClick={onManualDone} disabled={busy !== null}>Yes, I posted it</button>
          </div>
        )}

        <button className="btn w-full !py-3" onClick={onPublish} disabled={busy !== null || !comment.trim() || (!toX && !toSite) || (toX && xTooLong) || scheduleInvalid}>
          {busy === "publish"
            ? "Saving…"
            : when === "later"
              ? "Schedule"
              : `Post to ${[toSite && "website", toX && (xVia === "app" ? "X app" : "X")].filter(Boolean).join(" + ") || "…"}`}
        </button>
        {story.status === "posted" && <p className="text-xs text-ink3 -mt-2">You&apos;ve already posted this story once. Posting again creates new posts.</p>}
      </section>
    </div>
  );
}
