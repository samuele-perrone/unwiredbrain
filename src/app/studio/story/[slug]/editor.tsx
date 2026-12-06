"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { attachArticle, cleanAction, draftAction, publishAction } from "../../actions";
import { nextHref, withQueue } from "@/lib/queue";
import type { CleanResult, Drafts, StoryStatus } from "@/lib/types";

interface Props {
  story: { id: string; comment: string; clean?: CleanResult; drafts?: Drafts; quoteUrl: string; status: StoryStatus; url: string };
  needsArticle: boolean;
  ai: boolean;
  /** Stories still to write after this one (picked together on the News list). */
  queue: string[];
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

/** Write a comment on a story and post it to unwiredbrain.com. Sharing to X, Facebook and Instagram comes next, on the share page. */
export function Editor({ story, needsArticle, ai, queue }: Props) {
  const router = useRouter();
  // Unique ids: Next keeps recently visited pages mounted (hidden), so fixed ids would repeat.
  const id = useId();
  const [comment, setComment] = useState(story.comment);
  const [clean, setClean] = useState<CleanResult | null>(null);
  const [cleanBase, setCleanBase] = useState("");
  const [headline, setHeadline] = useState(story.drafts?.siteHeadline ?? "");
  const [body, setBody] = useState(story.drafts?.siteBody ?? "");
  // When to publish: now, or at a chosen local date/time (datetime-local value, the browser's timezone).
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const [articleUrl, setArticleUrl] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; links?: { label: string; href: string }[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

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
      const r = await draftAction(story.id, comment, "");
      if (!r.ok) return setMsg({ kind: "err", text: r.error });
      setHeadline(r.data.siteHeadline);
      setBody(r.data.siteBody);
    });

  const onAttach = () =>
    run("attach", async () => {
      const r = await attachArticle(story.id, articleUrl);
      setMsg(r.ok ? { kind: "ok", text: `Read “${r.data.title}”. Clean and drafts will now use the full article.` } : { kind: "err", text: r.error });
      if (r.ok) setArticleUrl("");
    });

  const scheduleInvalid = when === "later" && !isFutureLocal(at);

  const onPublish = () =>
    run("publish", async () => {
      const publishAt = when === "later" && at ? new Date(at).toISOString() : undefined;
      const r = await publishAction(story.id, { comment, xText: comment, siteHeadline: headline, siteBody: body, quoteUrl: "", toX: false, toSite: true, publishAt });
      if (!r.ok || !r.data.siteUrl) return setMsg({ kind: "err", text: r.ok ? "Nothing was posted." : r.error });
      const shareHref = withQueue(`/studio/posted/${r.data.siteUrl.replace("/takes/", "")}#share`, queue);
      if (!publishAt) return router.push(shareHref);
      const whenText = new Date(publishAt).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      setMsg({
        kind: "ok",
        text: `Scheduled for ${whenText}. It appears on unwiredbrain.com then, and the share buttons wait in Posted.`,
        links: [{ label: "See it in Posted", href: "/studio/posted" }, ...(queue.length ? [{ label: "Next story →", href: nextHref(queue) }] : [])],
      });
    });

  return (
    <div className="flex flex-col gap-4">
      {needsArticle && (
        <div className="rounded-2xl border border-line p-3 flex flex-col gap-2">
          <label htmlFor={`${id}-article`} className="label">Optional · paste the original article link for better facts</label>
          <div className="flex gap-2">
            <input id={`${id}-article`} className="field !py-2 text-sm" placeholder="https://…" value={articleUrl} onChange={(e) => setArticleUrl(e.target.value)} inputMode="url" />
            <button className="btn btn-ghost" onClick={onAttach} disabled={!articleUrl || busy !== null}>{busy === "attach" ? "Reading…" : "Read"}</button>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-take bg-takewash p-4 flex flex-col gap-3">
        <label htmlFor={`${id}-comment`} className="label !text-take">Your opinion</label>
        <textarea
          id={`${id}-comment`}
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
          <h2 className="font-display text-lg font-semibold">On unwiredbrain.com</h2>
          <button className="btn btn-ghost" onClick={onDraft} disabled={!comment.trim() || busy !== null}>
            {busy === "draft" ? "Drafting…" : ai ? "✦ Draft from my opinion" : "Fill from my opinion"}
          </button>
        </div>
        <div className="flex flex-col gap-2 -mt-2">
          <input className="field !py-2 font-display" aria-label="Website headline" placeholder="Headline (leave empty to use the article's)" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          <textarea className="field min-h-20 text-sm" aria-label="Website context" placeholder="Optional · 2–3 sentences of context under your opinion" value={body} onChange={(e) => setBody(e.target.value)} />
          <p className="text-xs text-ink3">The post links the original article. After posting you get buttons to share it on X, Facebook and Instagram.</p>
        </div>

        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono" role="radiogroup" aria-label="When to publish">
            <span className="text-ink3">When:</span>
            <button type="button" role="radio" aria-checked={when === "now"} onClick={() => setWhen("now")} className={`px-2.5 py-1 rounded-full border ${when === "now" ? "border-ink text-ink" : "border-line text-ink3"}`}>Now</button>
            <button type="button" role="radio" aria-checked={when === "later"} onClick={() => setWhen("later")} className={`px-2.5 py-1 rounded-full border ${when === "later" ? "border-ink text-ink" : "border-line text-ink3"}`}>Schedule</button>
          </div>
          {when === "later" && (
            <>
              <label htmlFor={`${id}-at`} className="sr-only">Publish at</label>
              <input id={`${id}-at`} type="datetime-local" className="field !py-2 font-mono text-sm" value={at} onChange={(e) => setAt(e.target.value)} />
            </>
          )}
        </div>

        {msg && (
          <div className={`rounded-xl p-3 text-sm ${msg.kind === "err" ? "bg-takewash text-take" : "bg-wash text-ink"}`} role="status">
            {msg.text}
            {msg.links?.map((l) => (
              <Link key={l.href} href={l.href} className="ml-3 underline">{l.label}</Link>
            ))}
          </div>
        )}

        <button className="btn w-full !py-3" onClick={onPublish} disabled={busy !== null || !comment.trim() || scheduleInvalid}>
          {busy === "publish" ? "Posting…" : when === "later" ? "Schedule on unwiredbrain.com" : "Post to unwiredbrain.com"}
        </button>
        {story.status === "posted" && <p className="text-xs text-ink3 -mt-2">You&apos;ve already posted this story once. Posting again creates a new post.</p>}
      </section>
    </div>
  );
}
