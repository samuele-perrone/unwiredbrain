import Link from "next/link";
import { readDB } from "@/lib/store";
import { timeAgo } from "@/lib/time";
import { StoryImage } from "@/components/StoryImage";
import { DeleteButton } from "./delete-button";
import { DueShares } from "./due-shares";
import { dueShares, fmtWhen, isScheduled } from "@/lib/posts";
import { editHref, postHref } from "@/lib/slug";

export default async function PostedPage() {
  const db = await readDB();
  const posts = [...db.posts].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  const storyOf = (id: string) => db.stories.find((s) => s.id === id);
  const title = (id: string) => storyOf(id)?.title ?? "Story";
  const due = dueShares(db.posts).map((p) => ({ postId: p.id, headline: p.headline ?? title(p.storyId), comment: p.comment, text: p.xShare!.text }));
  const scheduledIds = new Set(db.posts.filter((p) => isScheduled(p)).map((p) => p.id));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-semibold">Posted</h1>
        <p className="text-ink2 text-sm mt-1">{posts.length} posts · {db.voice.length} voice examples saved</p>
      </div>
      <DueShares items={due} />
      {posts.length === 0 ? (
        <p className="text-ink2">Nothing posted yet. Pick a story from the News tab and write about it.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((p) => (
            <li key={p.id} className="rounded-2xl border border-line bg-paper p-4 grid grid-cols-[72px_1fr] gap-3">
              <StoryImage src={storyOf(p.storyId)?.image} source={storyOf(p.storyId)?.source ?? ""} className="aspect-square w-[72px]" rounded="rounded-lg" />
              <div className="flex flex-col gap-2 min-w-0">
              <div className="label flex gap-3">
                <span>{({ x: "X", site: "Website", facebook: "Facebook", instagram: "Instagram" } as const)[p.platform]}</span>
                {scheduledIds.has(p.id) && <span className="text-take">Scheduled · {fmtWhen(p.publishAt!)}</span>}
                {p.xShare && !p.xShare.done && <span>+ X share</span>}
                <span className="normal-case tracking-normal">{timeAgo(p.postedAt)}{p.editedAt ? " · edited" : ""}</span>
              </div>
              <Link href={editHref(p)} className="font-display font-semibold hover:underline">{title(p.storyId)}</Link>
              <p className="text-take">{p.comment}</p>
              {p.platform !== "site" && <p className="text-sm text-ink2 whitespace-pre-line">{p.text}</p>}
              {(p.platform === "site" || p.externalUrl) && (
                <div className="flex flex-wrap items-center gap-4">
                  <a href={p.platform === "site" ? postHref(p) : p.externalUrl} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">Open ↗</a>
                  {p.platform === "site" && <a href={`/api/card/${p.id}`} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">Square card ↗</a>}
                  {p.platform === "site" && <a href={`/api/card/${p.id}?format=wide`} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">Wide card ↗</a>}
                  {p.platform === "site" && <Link href={editHref(p)} className="label hover:text-ink">Edit</Link>}
                  {p.platform === "site" && !scheduledIds.has(p.id) && (
                    <Link href={`${editHref(p)}#share`} className="label !text-take hover:underline">Share to accounts</Link>
                  )}
                  <DeleteButton postId={p.id} platform={p.platform} />
                </div>
              )}
              {p.platform !== "site" && !p.externalUrl && <DeleteButton postId={p.id} platform={p.platform} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
