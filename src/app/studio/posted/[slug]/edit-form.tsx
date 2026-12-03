"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updatePost } from "../../actions";
import { DeleteButton } from "../delete-button";
import { ShareMenu } from "@/components/ShareMenu";
import type { Platform } from "@/lib/types";

interface Props {
  post: { id: string; platform: Platform; headline: string; comment: string; text: string; externalUrl?: string; href: string; shareUrl: string; publishAt?: string };
}

/** ISO → value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EditForm({ post }: Props) {
  const [headline, setHeadline] = useState(post.headline);
  const [comment, setComment] = useState(post.comment);
  const [text, setText] = useState(post.text);
  const [at, setAt] = useState(() => toLocalInput(post.publishAt));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const atChanged = Boolean(post.publishAt) && at !== toLocalInput(post.publishAt);
  const dirty = headline !== post.headline || comment !== post.comment || text !== post.text || atChanged;

  if (post.platform !== "site") {
    return (
      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
        <p className="text-take">{post.comment}</p>
        <p className="text-sm text-ink2 whitespace-pre-line">{post.text}</p>
        <p className="text-sm text-ink2">Posts on other platforms can&apos;t be edited from here. Change it on the platform itself, or delete it there and share again.</p>
        <div className="flex flex-wrap items-center gap-4">
          {post.externalUrl && <a href={post.externalUrl} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">Open ↗</a>}
          <DeleteButton postId={post.id} platform={post.platform} redirectTo="/studio/posted" />
        </div>
      </section>
    );
  }

  const save = (publishNow = false) =>
    start(async () => {
      const publishAt = publishNow ? null : atChanged && at ? new Date(at).toISOString() : undefined;
      const r = await updatePost(post.id, { headline, comment, text, publishAt });
      setMsg(
        r.ok
          ? { ok: true, text: publishNow ? "Published. It's live on your website now." : post.publishAt ? "Saved. It's still scheduled." : "Saved. Your website shows the new version." }
          : { ok: false, text: r.error },
      );
      if (r.ok) router.refresh();
    });

  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
        <label htmlFor="headline" className="label">Headline</label>
        <input id="headline" className="field font-display font-semibold" value={headline} onChange={(e) => setHeadline(e.target.value)} />
        <label htmlFor="comment" className="label !text-take">Your comment</label>
        <textarea id="comment" className="field min-h-28 text-[1.05rem] border-take" value={comment} onChange={(e) => setComment(e.target.value)} />
        <label htmlFor="text" className="label">Context under your comment</label>
        <textarea id="text" className="field min-h-24 text-sm" value={text} onChange={(e) => setText(e.target.value)} />
      </div>

      {post.publishAt && (
        <div className="rounded-2xl border border-take bg-takewash p-4 flex flex-col gap-2">
          <label htmlFor="at" className="label !text-take">Scheduled to go live</label>
          <input id="at" type="datetime-local" className="field !py-2 font-mono text-sm" value={at} onChange={(e) => setAt(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-red" onClick={() => save(true)} disabled={pending || !comment.trim()}>Publish now</button>
          </div>
        </div>
      )}

      {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-wash" : "bg-takewash text-take"}`} role="status">{msg.text}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" onClick={() => save()} disabled={pending || !dirty || !comment.trim()}>{pending ? "Saving…" : "Save changes"}</button>
        {!post.publishAt && <a href={post.href} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">View on site ↗</a>}
        {!post.publishAt && <ShareMenu url={post.shareUrl} headline={headline} comment={comment} variant="full" />}
        <span className="flex-1" />
        <DeleteButton postId={post.id} platform="site" redirectTo="/studio/posted" />
      </div>
      <p className="text-xs text-ink3">Share cards update automatically. If you already shared the link on X, X may keep showing the old card for a while.</p>
    </section>
  );
}
