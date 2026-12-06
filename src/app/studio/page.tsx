import Link from "next/link";
import { readDB } from "@/lib/store";
import { latest } from "@/lib/ingest";
import { TOPICS, topicById } from "@/lib/topics";
import { timeAgo } from "@/lib/time";
import { refreshFeed } from "./actions";
import { SubmitButton } from "./submit-button";
import { dueShares, isScheduled } from "@/lib/posts";
import { storyHref } from "@/lib/slug";
import { NewsPicker, type PickItem } from "./news-picker";
import type { TopicId } from "@/lib/types";

export default async function News({ searchParams }: PageProps<"/studio">) {
  const q = await searchParams;
  const topic = TOPICS.some((t) => t.id === q.topic) ? (q.topic as TopicId) : undefined;
  const db = await readDB();
  const list = latest(db.stories, { topic, posts: db.posts });
  const due = dueShares(db.posts).length;
  const scheduled = db.posts.filter((p) => isScheduled(p)).length;
  const items: PickItem[] = list.map((s) => {
    const t = topicById(s.topic);
    const href = storyHref(s);
    return { id: s.id, href, slug: href.split("/").pop()!, title: s.title, summary: s.summary, source: s.source, ago: timeAgo(s.publishedAt), image: s.image, topic: t.label, color: t.color };
  });

  return (
    <div className="flex flex-col gap-5 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">{db.lastIngestAt ? `Updated ${timeAgo(db.lastIngestAt)} · every 6 hours` : "Not loaded yet"}</div>
          <h1 className="font-display text-3xl font-semibold">Latest news</h1>
          <p className="text-ink2 text-sm mt-1">Pick one to write about, or select several.</p>
        </div>
        <form action={refreshFeed}>
          <SubmitButton className="btn btn-ghost" pending="Fetching news…">Fetch latest</SubmitButton>
        </form>
      </div>

      {(due > 0 || scheduled > 0) && (
        <Link href="/studio/posted" className="rounded-2xl border border-take bg-takewash px-4 py-3 flex items-center justify-between gap-3 text-sm">
          <span>
            {due > 0 && <b className="font-display font-semibold">{due} ready to share</b>}
            {due > 0 && scheduled > 0 && " · "}
            {scheduled > 0 && <span className="text-ink2">{scheduled} scheduled</span>}
          </span>
          <span className="label">Open ↗</span>
        </Link>
      )}

      <nav aria-label="Categories" className="-mx-4 px-4 overflow-x-auto">
        <ul className="flex gap-2 w-max pb-1">
          {[{ id: undefined, label: "All", color: "var(--ink)" }, ...TOPICS].map((t) => {
            const on = t.id === topic;
            return (
              <li key={t.id ?? "all"}>
                <Link
                  href={t.id ? `/studio?topic=${t.id}` : "/studio"}
                  aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-display ${on ? "border-ink bg-ink text-paper font-semibold" : "border-line text-ink2 hover:text-ink"}`}
                >
                  {t.id && <i className="inline-block w-2 h-2 rounded-full" style={{ background: t.color }} />}
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center flex flex-col gap-3 items-center">
          <p className="font-display text-lg">Nothing waiting.</p>
          <p className="text-ink2 text-sm max-w-sm">Tap “Fetch latest” to pull the newest stories, or add any article with a link.</p>
          <Link href="/studio/add" className="btn btn-ghost">Add a link</Link>
        </div>
      ) : (
        <NewsPicker key={topic ?? "all"} items={items} />
      )}
    </div>
  );
}
