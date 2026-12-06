import Link from "next/link";
import { notFound } from "next/navigation";
import { readDB } from "@/lib/store";
import { topicById } from "@/lib/topics";
import { timeAgo } from "@/lib/time";
import { StoryImage } from "@/components/StoryImage";
import { EditForm } from "./edit-form";
import { ChannelShare, type PastShare } from "./channel-share";
import { isScheduled } from "@/lib/posts";
import { findPost, postHref } from "@/lib/slug";
import { appUrl } from "@/lib/x";
import { nextHref } from "@/lib/queue";

export default async function EditPostPage({ params, searchParams }: PageProps<"/studio/posted/[slug]">) {
  const { slug } = await params;
  const { queue: rawQueue } = await searchParams;
  const queue = String(rawQueue ?? "").split(",").filter(Boolean);
  const db = await readDB();
  const post = findPost(db.posts, slug);
  if (!post) notFound();
  const story = db.stories.find((s) => s.id === post.storyId);
  const t = topicById(story?.topic ?? "world");

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <Link href="/studio/posted" className="label hover:text-ink">← Posted</Link>
      <div className="flex gap-4 items-start">
        <StoryImage src={story?.image} source={story?.source ?? ""} color={t.color} className="aspect-square w-20 shrink-0" rounded="rounded-lg" />
        <div className="flex flex-col gap-1 min-w-0">
          <div className="label">
            {({ x: "X", site: "Website", facebook: "Facebook", instagram: "Instagram" } as const)[post.platform]} · posted {timeAgo(post.postedAt)}
            {post.editedAt ? ` · edited ${timeAgo(post.editedAt)}` : ""}
          </div>
          <h1 className="font-display text-2xl font-semibold leading-tight">{story?.title ?? "Story"}</h1>
          {story && <a href={story.url} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">{story.source} ↗</a>}
        </div>
      </div>
      {post.platform === "site" && !isScheduled(post) && (
        <ChannelShare
          postId={post.id}
          takeUrl={`${appUrl()}${postHref(post)}`}
          cardUrl={`/api/card/${post.id}`}
          headline={post.headline ?? story?.title ?? ""}
          comment={post.comment}
          source={story?.source ?? ""}
          next={queue.length ? { href: nextHref(queue), left: queue.length } : undefined}
          past={db.posts
            .filter((p) => p.platform !== "site" && (p.sharedFrom === post.id || (!p.sharedFrom && p.storyId === post.storyId)))
            .sort((a, b) => b.postedAt.localeCompare(a.postedAt))
            .map((p): PastShare => ({ platform: p.platform as PastShare["platform"], url: p.externalUrl, ago: timeAgo(p.postedAt) }))}
        />
      )}
      <EditForm
        post={{ id: post.id, platform: post.platform, headline: post.headline ?? "", comment: post.comment, text: post.text, externalUrl: post.externalUrl, href: postHref(post), shareUrl: `${appUrl()}${postHref(post)}`, publishAt: isScheduled(post) ? post.publishAt : undefined }}
      />
    </div>
  );
}
