import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { eventKey, isBot } from "@/lib/event-key";
import { normQuery } from "@/lib/insights";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { FeedCard } from "@/components/feed/FeedCard";
import { Trending } from "@/components/feed/Trending";
import { ViewTracker } from "@/components/feed/ViewTracker";
import { GoogleButton } from "@/components/feed/Account";
import { Icon } from "@/components/feed/icons";
import { RoundupPrompt } from "@/components/feed/RoundupPrompt";
import { loadFeed } from "@/lib/news";
import { inTopics, leaderboard, searchItems, type FeedItem } from "@/lib/feed";
import { buildProfile, rankForYou, type Ranked } from "@/lib/recommend";
import { counts, likeCounts, recordEvent } from "@/lib/social";
import { getViewer } from "@/lib/viewer";
import { signInEnabled } from "@/lib/google";
import { TOPICS, topicById } from "@/lib/topics";
import { SITE_NAME, SITE_URL, SOCIALS, TAGLINE } from "@/lib/site";
import type { TopicId } from "@/lib/types";

const PAGE = 30;

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * The news feed page: the home page (`/`) and each topic's own page (`/topics/<id>`, so search engines can index
 * "AI & tech news" and so on). Search results (`?q=`) are not indexed (see the pages' metadata).
 */
export function FeedPage({ searchParams, topic }: { searchParams: SP; topic?: TopicId }) {
  return (
    <div className="flex-1 flex flex-col">
      {!topic && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "WebSite", name: SITE_NAME, url: SITE_URL, description: TAGLINE, potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/?q={search_term_string}`, "query-input": "required name=search_term_string" } },
              { "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/apple-icon`, sameAs: SOCIALS },
            ],
          }),
        }}
      />}
      <SiteHeader />
      <h1 className="sr-only">{topic ? `${topicById(topic).label} news: the latest from trusted sources` : `${SITE_NAME}: the latest news from trusted sources`}</h1>
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} forced={topic} />
      </Suspense>
      <SiteFooter />
      <ViewTracker />
    </div>
  );
}

function FeedSkeleton() {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 flex-1" aria-busy="true">
      <p className="sr-only">Loading the news…</p>
      <div className="mx-auto max-w-[620px] flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-80 rounded-2xl border border-line bg-paper animate-pulse" />
        ))}
      </div>
    </main>
  );
}

/** A picture already shown higher on the page isn't shown again: later cards with it get the topic artwork. */
function withoutRepeats(items: FeedItem[]): FeedItem[] {
  const seen = new Set<string>();
  return items.map((i) => {
    if (!i.photo) return i;
    if (seen.has(i.photo.src)) return { ...i, photo: undefined };
    seen.add(i.photo.src);
    return i;
  });
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** A link within the feed: the topic becomes the path (/topics/ai), the rest stays in the query (?tab=, ?q=, ?n=). */
function href(base: Record<string, string | undefined>, change: Record<string, string | undefined>) {
  const { topic, ...rest } = { ...base, ...change };
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(rest)) if (v) p.set(k, v);
  const s = p.toString();
  const path = topic ? `/topics/${topic}` : "/";
  return s ? `${path}?${s}` : path;
}

async function Feed({ searchParams, forced }: { searchParams: SP; forced?: TopicId }) {
  const sp = await searchParams;
  await io(); // ranking reads the clock: per request
  const q = one(sp.q).trim().slice(0, 100);
  const topicParam = one(sp.topic);
  const topic = forced ?? (TOPICS.some((t) => t.id === topicParam) ? (topicParam as TopicId) : undefined);
  const tab = one(sp.tab) === "latest" ? "latest" : "foryou";
  const n = Math.min(200, Math.max(PAGE, Number(one(sp.n)) || PAGE));

  // Searches are counted (anonymously, once per reader per term per day) for Studio → Insights.
  if (q && !one(sp.n)) {
    const h = await headers();
    if (!isBot(h)) after(async () => recordEvent(await eventKey(h, normQuery(q), "search"), normQuery(q), "search").catch(() => {}));
  }

  const [{ items, lastIngestAt }, viewer, day] = await Promise.all([loadFeed(), getViewer(), counts(24).catch(() => new Map())]);
  const week = day.size >= 3 ? day : await counts(168).catch(() => new Map());
  const user = viewer.user;
  const myTopics = user?.topics ?? null;

  // Search looks through everything; otherwise the reader's own topics (or the chosen chip).
  let pool: FeedItem[] = q ? searchItems(items, q) : inTopics(items, myTopics);
  if (topic) pool = inTopics(q ? pool : items, [topic]);

  // Only stars shape For you, and only from the news fetch after they were made (likes/dislikes never reorder).
  const profile = buildProfile(viewer.reactions, lastIngestAt);
  const ranked: Ranked<FeedItem>[] = tab === "latest" || q ? pool.map((item) => ({ item, score: 0 })) : rankForYou(pool, profile);
  const shown = ranked.slice(0, n);
  const likes = await likeCounts(shown.map((r) => r.item.id)).catch(() => new Map<string, number>());
  const mine = new Map(viewer.reactions.map((r) => [r.itemId, r]));
  const leaders = leaderboard(inTopics(items, myTopics), week);
  const boardTitle = week.size === 0 ? "Most talked about" : week === day ? "Most read today" : "Most read this week";
  const chips = myTopics ? TOPICS.filter((t) => myTopics.includes(t.id)) : TOPICS;
  const base = { q: q || undefined, topic, tab: tab === "latest" ? "latest" : undefined };
  const notice = one(sp.saved) === "topics" ? "Your topics are saved." : one(sp.deleted) ? "Your account and everything in it were deleted." : "";

  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-4 py-5 flex-1 grid gap-6 lg:grid-cols-[200px_minmax(0,620px)_300px] lg:justify-center">
      {/* Left column (large screens): sections and topics */}
      <nav aria-label="Sections" className="hidden lg:flex flex-col gap-5 sticky top-20 self-start">
        <ul className="flex flex-col gap-1 font-display font-medium">
          <li><Link href="/" aria-current={!q && !topic && tab === "foryou" ? "page" : undefined} className="block rounded-xl px-3 py-2 hover:bg-wash aria-[current=page]:bg-wash aria-[current=page]:font-semibold">For you</Link></li>
          <li><Link href="/?tab=latest" aria-current={!q && !topic && tab === "latest" ? "page" : undefined} className="block rounded-xl px-3 py-2 hover:bg-wash aria-[current=page]:bg-wash aria-[current=page]:font-semibold">Latest</Link></li>
          <li><Link href="/starred" className="block rounded-xl px-3 py-2 hover:bg-wash">Starred</Link></li>
          <li><Link href="/account" className="block rounded-xl px-3 py-2 hover:bg-wash">{user ? "Your topics" : "Account"}</Link></li>
        </ul>
        <div>
          <h2 className="label px-3 mb-1">Topics</h2>
          <ul className="flex flex-col text-sm">
            {chips.map((t) => (
              <li key={t.id}>
                <Link href={href(base, { topic: t.id, q: undefined })} aria-current={topic === t.id ? "page" : undefined} className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-ink2 hover:bg-wash hover:text-ink aria-[current=page]:text-ink aria-[current=page]:font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ background: t.color }} aria-hidden="true" /> {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Centre: the feed */}
      <div className="flex flex-col gap-4 min-w-0">
        {notice && <p role="status" className="rounded-xl border border-line bg-paper px-4 py-2 text-sm">{notice}</p>}

        <form action={topic ? `/topics/${topic}` : "/"} role="search" className="relative">
          <label htmlFor="q" className="sr-only">Search the news</label>
          <Icon name="search" className="h-5 w-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink3 pointer-events-none" />
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Search the news" enterKeyHint="search" className="field !rounded-full !pl-11 !py-2.5" />
        </form>

        {!q && (
          <div className="flex items-center gap-1 border-b border-line lg:hidden" role="navigation" aria-label="Feed">
            {[
              { id: "foryou", label: "For you" },
              { id: "latest", label: "Latest" },
            ].map((t) => (
              <Link key={t.id} href={href(base, { tab: t.id === "latest" ? "latest" : undefined })} aria-current={tab === t.id ? "page" : undefined} className="px-4 py-2.5 font-display font-medium text-ink2 border-b-2 border-transparent -mb-px aria-[current=page]:text-ink aria-[current=page]:border-ink">
                {t.label}
              </Link>
            ))}
            <Link href="/starred" className="px-4 py-2.5 font-display font-medium text-ink2">Starred</Link>
          </div>
        )}

        <nav aria-label="Topics" className="no-scrollbar -mx-4 px-4 flex gap-2 overflow-x-auto pb-1">
          <Link href={href(base, { topic: undefined })} aria-current={!topic ? "page" : undefined} className="shrink-0 rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-display font-medium aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:border-ink">
            {myTopics ? "My topics" : "All"}
          </Link>
          {chips.map((t) => (
            <Link key={t.id} href={href(base, { topic: t.id })} aria-current={topic === t.id ? "page" : undefined} className="shrink-0 rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-display font-medium aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:border-ink">
              {t.label}
            </Link>
          ))}
          {user && (
            <Link href="/account#topics" className="shrink-0 rounded-full border border-dashed border-line px-3.5 py-1.5 text-sm font-display font-medium text-ink2">
              Edit topics
            </Link>
          )}
        </nav>

        {!q && !topic && (
          <div className="lg:hidden">
            <Trending leaders={leaders} title={boardTitle} layout="row" />
          </div>
        )}

        <h2 className="sr-only">{q ? `Results for “${q}”` : topic ? topicById(topic).label : tab === "latest" ? "Latest news" : "Your feed"}</h2>
        {q && (
          <p className="text-sm text-ink2" role="status">
            {ranked.length ? `${ranked.length} ${ranked.length === 1 ? "story" : "stories"} for “${q}”${topic ? ` in ${topicById(topic).label}` : ""}.` : `No stories match “${q}”. Try fewer or different words.`}{" "}
            <Link href={href(base, { q: undefined })} className="underline underline-offset-4">Clear search</Link>
          </p>
        )}
        {!q && ranked.length === 0 && <p className="py-16 text-center text-ink2">No news here yet. Check back soon.</p>}

        <ul className="flex flex-col gap-4">
          {withoutRepeats(shown.map((r) => r.item)).map((item, i) => [shown[i], item] as const).map(([r, item], i) => (
            <li key={r.item.id}>
              <FeedCard
                item={item}
                state={{ vote: mine.get(r.item.id)?.vote ?? 0, starred: mine.get(r.item.id)?.starred ?? false }}
                likes={likes.get(r.item.id) ?? 0}
                reason={r.reason}
                siteUrl={SITE_URL}
                priority={i === 0}
              />
            </li>
          ))}
        </ul>
        {ranked.length > n && (
          <Link href={href(base, { n: String(n + PAGE) })} scroll={false} className="press mx-auto">
            Show more
          </Link>
        )}
      </div>

      {/* Right column (under the feed on phones): leaderboard, sign-in, newsletter */}
      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 self-start w-full" aria-label="More">
        <div className="hidden lg:block">
          <Trending leaders={leaders} title={boardTitle} layout="column" />
        </div>
        {!user && signInEnabled() && (
          <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3" aria-labelledby="join">
            <h2 id="join" className="font-display font-semibold text-lg">Make it yours</h2>
            <p className="text-sm text-ink2">Sign in to keep your stars and likes on every device and choose the topics in your feed.</p>
            <GoogleButton />
          </section>
        )}
        {user && !user.roundupAt && !viewer.emailsAsked && <RoundupPrompt />}
        <NewsletterSignup compact />
      </aside>
    </main>
  );
}
