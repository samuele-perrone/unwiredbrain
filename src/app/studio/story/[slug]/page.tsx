import Link from "next/link";
import { notFound } from "next/navigation";
import { readDB } from "@/lib/store";
import { topicById } from "@/lib/topics";
import { timeAgo } from "@/lib/time";
import { aiEnabled } from "@/lib/ai";
import { Editor } from "./editor";
import { StoryImage } from "@/components/StoryImage";
import { findStory } from "@/lib/slug";
import { nextHref } from "@/lib/queue";

export default async function StoryPage({ params, searchParams }: PageProps<"/studio/story/[slug]">) {
  const { slug } = await params;
  const { queue: rawQueue } = await searchParams;
  // Stories still to write after this one, picked together on the News list.
  const queue = String(rawQueue ?? "").split(",").filter(Boolean);
  const db = await readDB();
  const story = findStory(db.stories, slug);
  if (!story) notFound();
  const t = topicById(story.topic);
  const isFeedLink = story.url.includes("news.google.com");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/studio" className="label hover:text-ink">← News</Link>
        {queue.length > 0 && (
          <span className="flex items-center gap-3">
            <span className="label">{queue.length} more selected after this</span>
            <Link href={nextHref(queue)} className="label underline hover:text-ink">Skip to next →</Link>
          </span>
        )}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr] items-start">
        <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3 lg:sticky lg:top-20">
          <StoryImage src={story.image} source={story.source} color={t.color} className="aspect-[16/9] w-full -mt-1" priority />
          <div className="label flex flex-wrap gap-x-3 gap-y-1 items-center">
            <span className="flex items-center gap-1.5">
              <i className="inline-block w-2 h-2 rounded-full" style={{ background: t.color }} />
              {t.label}
            </span>
            <span className="normal-case tracking-normal">{story.source}</span>
            <span className="normal-case tracking-normal">{timeAgo(story.publishedAt)}</span>
          </div>
          <h1 className="font-display text-xl md:text-2xl font-semibold leading-tight">{story.title}</h1>
          {story.summary && <p className="text-ink2">{story.summary}</p>}
          {story.articleText ? (
            <details className="text-sm text-ink2">
              <summary className="label cursor-pointer">Article text ({Math.round(story.articleText.length / 1000)}k chars read)</summary>
              <div className="mt-2 max-h-72 overflow-auto whitespace-pre-line pr-2">{story.articleText}</div>
            </details>
          ) : null}
          <a href={story.url} target="_blank" rel="noopener noreferrer" className="label hover:text-ink self-start">
            Open original ↗
          </a>
        </section>

        <Editor
          key={story.id}
          story={{ id: story.id, comment: story.comment ?? "", clean: story.clean, drafts: story.drafts, quoteUrl: story.quoteUrl ?? "", status: story.status, url: story.url }}
          needsArticle={isFeedLink || !story.articleText}
          ai={aiEnabled()}
          queue={queue}
        />
      </div>
    </div>
  );
}
