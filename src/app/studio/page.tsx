import Link from "next/link";
import { readDB } from "@/lib/store";
import { doneToday as countDone, tonight } from "@/lib/ingest";
import { topicById } from "@/lib/topics";
import { timeAgo } from "@/lib/time";
import { refreshFeed, skipStory } from "./actions";
import { SubmitButton } from "./submit-button";
import { StoryImage } from "@/components/StoryImage";
import { dueShares, isScheduled } from "@/lib/posts";
import { storyHref } from "@/lib/slug";

export default async function Tonight() {
  const db = await readDB();
  const list = tonight(db.stories);
  const doneToday = countDone(db.stories);
  const due = dueShares(db.posts).length;
  const scheduled = db.posts.filter((p) => isScheduled(p)).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">{db.lastIngestAt ? `Updated ${timeAgo(db.lastIngestAt)}` : "Not loaded yet"}</div>
          <h1 className="font-display text-3xl font-semibold">Tonight</h1>
          <p className="text-ink2 text-sm mt-1">
            {list.length} to read{doneToday ? ` · ${doneToday} done` : ""}
          </p>
        </div>
        <form action={refreshFeed}>
          <SubmitButton className="btn btn-ghost" pending="Fetching news…">Fetch latest</SubmitButton>
        </form>
      </div>

      {(due > 0 || scheduled > 0) && (
        <Link href="/studio/posted" className="rounded-2xl border border-take bg-takewash px-4 py-3 flex items-center justify-between gap-3 text-sm">
          <span>
            {due > 0 && <b className="font-display font-semibold">{due} ready to share on X</b>}
            {due > 0 && scheduled > 0 && " · "}
            {scheduled > 0 && <span className="text-ink2">{scheduled} scheduled</span>}
          </span>
          <span className="label">Open ↗</span>
        </Link>
      )}

      {list.length > 0 && (
        <div className="h-1 rounded bg-wash overflow-hidden">
          <div className="h-full bg-ink" style={{ width: `${Math.round((doneToday / (doneToday + list.length)) * 100)}%` }} />
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center flex flex-col gap-3 items-center">
          <p className="font-display text-lg">Nothing waiting.</p>
          <p className="text-ink2 text-sm max-w-sm">Tap “Fetch latest” to pull today&apos;s top stories for your topics, or add any article with a link.</p>
          <Link href="/studio/add" className="btn btn-ghost">Add a link</Link>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((s) => {
            const t = topicById(s.topic);
            return (
              <li key={s.id} className="rounded-2xl border border-line bg-paper overflow-hidden flex flex-col shadow-[0_10px_24px_-20px_rgba(0,0,0,.45)]">
                <Link href={storyHref(s)} tabIndex={-1} aria-hidden="true">
                  <StoryImage src={s.image} source={s.source} color={t.color} rounded="" className="aspect-[16/9] w-full" />
                </Link>
                <div className="p-4 flex flex-col gap-2 flex-1">
                <div className="label flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex items-center gap-1.5">
                    <i className="inline-block w-2 h-2 rounded-full" style={{ background: t.color }} />
                    {t.label}
                  </span>
                  <span className="normal-case tracking-normal">{s.source}</span>
                  <span className="normal-case tracking-normal">{timeAgo(s.publishedAt)}</span>
                </div>
                <Link href={storyHref(s)} className="font-display font-semibold text-[1.05rem] leading-snug hover:underline">
                  {s.title}
                </Link>
                {s.summary && <p className="text-sm text-ink2 line-clamp-3">{s.summary}</p>}
                <div className="grid grid-cols-[1fr_1.4fr] gap-2 mt-auto pt-2">
                  <form action={skipStory.bind(null, s.id)}>
                    <SubmitButton className="btn btn-ghost w-full" pending="…">Skip</SubmitButton>
                  </form>
                  <Link href={storyHref(s)} className="btn btn-red">Comment</Link>
                </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
