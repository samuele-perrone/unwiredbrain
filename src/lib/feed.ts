import { headlineWords, isUKStory, sameStory } from "./ingest";
import { isUKOutlet, sourceTier } from "./sources";
import { postHref } from "./slug";
import { isLive } from "./posts";
import type { Post, Story, TopicId } from "./types";
import { isOptedOut, teaser } from "./rights";
import type { CardPhoto } from "./pictures";

/**
 * The public news feed (unwiredbrain.com home): every recent story, each once (the most reliable free outlet's
 * version), newest first, plus Sam's live takes. Pure, so it's unit tested; ranking per person lives in recommend.ts.
 */

/** One card in the feed: a news story (opens the publisher's site) or one of Sam's takes (opens /takes/<slug>). */
export interface FeedItem {
  /** Story id, or "take:<post id>" for a take. Reactions and click counts use this id. */
  id: string;
  kind: "story" | "take";
  title: string;
  summary: string;
  source: string;
  topic: TopicId;
  url: string;
  image?: string;
  /** Freely licensed picture of the story's subject (Wikimedia) or a free Creative Commons photo (Openverse), credited on the card. */
  photo?: CardPhoto;
  publishedAt: string;
  /** How many other outlets ran the same story ("most talked about"). */
  coverage: number;
  uk?: boolean;
  /** Takes only: Sam's comment. */
  comment?: string;
  /** Takes only: the original article. */
  sourceUrl?: string;
}

/** What gets saved with a reaction, so starred stories survive after old news is cleared out. */
export type ItemSnapshot = Pick<FeedItem, "id" | "kind" | "title" | "summary" | "source" | "topic" | "url" | "image" | "photo" | "publishedAt" | "comment">;

export const snapshot = (i: FeedItem): ItemSnapshot => ({
  id: i.id,
  kind: i.kind,
  title: i.title,
  summary: i.summary.slice(0, 300),
  source: i.source,
  topic: i.topic,
  url: i.url,
  image: i.image,
  ...(i.photo ? { photo: i.photo } : {}),
  publishedAt: i.publishedAt,
  ...(i.comment ? { comment: i.comment } : {}),
});

/** Days of news the feed covers (falls back to the newest stories when it's been quiet). */
export const FEED_DAYS = 4;
const MIN_STORIES = 40;

const quality = (s: Story) => sourceTier(s.source) * 4 + Number(isUKOutlet(s.source)) * 2 + Number(!!s.image) + Number(s.summary.length > 40);

/** The topic most outlets filed a story under (ties: the best version's, which comes first). */
function mostCommon(topics: TopicId[]): TopicId {
  const n = new Map<TopicId, number>();
  for (const t of topics) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Stories → one item per story, from the best version (reliable, free, with an image), with its coverage count. */
export function clusterStories(stories: Story[], now = Date.now()): FeedItem[] {
  const since = now - FEED_DAYS * 864e5;
  const byDate = [...stories].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const listable = byDate.filter((s) => !s.url.includes("news.google.com") && !isOptedOut(s.source));
  let pool = listable.filter((s) => Date.parse(s.publishedAt) > since);
  if (pool.length < MIN_STORIES) pool = listable.slice(0, 400);

  const groups: { best: Story; words: Set<string>[]; sources: Set<string>; topics: TopicId[] }[] = [];
  // Index of every version's headline words, so each story is only compared with versions sharing a word
  // (same result as comparing with all of them, ~10× faster on a thousand headlines).
  const versions: { words: Set<string>; group: number }[] = [];
  const byWord = new Map<string, number[]>();
  const findGroup = (w: Set<string>) => {
    const shared = new Map<number, number>();
    for (const word of w) for (const v of byWord.get(word) ?? []) shared.set(v, (shared.get(v) ?? 0) + 1);
    let best = -1;
    for (const [v, n] of shared) if (n >= 3 && sameStory(w, versions[v].words) && (best < 0 || versions[v].group < best)) best = versions[v].group;
    return best;
  };
  const addVersion = (w: Set<string>, group: number) => {
    const v = versions.push({ words: w, group }) - 1;
    for (const word of w) byWord.set(word, [...(byWord.get(word) ?? []), v]);
  };
  for (const s of [...pool].sort((a, b) => quality(b) - quality(a) || b.publishedAt.localeCompare(a.publishedAt))) {
    const w = headlineWords(s.title);
    const gi = findGroup(w);
    const g = gi >= 0 ? groups[gi] : undefined;
    if (g) {
      addVersion(w, gi);
      g.words.push(w);
      g.sources.add(s.source);
      g.topics.push(s.topic);
      if (!g.best.image && s.image && quality(s) >= quality(g.best) - 1) g.best = { ...g.best, image: s.image };
    } else {
      addVersion(w, groups.length);
      groups.push({ best: s, words: [w], sources: new Set([s.source]), topics: [s.topic] });
    }
  }
  return groups
    .map(({ best: s, sources, topics }) => ({
      id: s.id,
      kind: "story" as const,
      title: s.title,
      summary: teaser(s.summary),
      source: s.source,
      topic: mostCommon(topics),
      url: s.url,
      image: s.image,
      ...(s.photo ? { photo: s.photo } : {}),
      publishedAt: s.publishedAt,
      coverage: sources.size - 1,
      ...(isUKStory(s) ? { uk: true } : {}),
    }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Sam's live website takes as feed items: the last week's, or at least the 3 newest. */
export function takeItems(posts: Post[], stories: Story[], now = Date.now()): FeedItem[] {
  const live = posts
    .filter((p) => p.platform === "site" && isLive(p, now))
    .sort((a, b) => (b.publishAt ?? b.postedAt).localeCompare(a.publishAt ?? a.postedAt));
  const since = now - 7 * 864e5;
  return live
    .filter((p, i) => i < 3 || Date.parse(p.publishAt ?? p.postedAt) > since)
    .map((p) => {
      const s = stories.find((x) => x.id === p.storyId);
      return {
        id: `take:${p.id}`,
        kind: "take" as const,
        title: p.headline || s?.title || "Unwired Brain take",
        summary: p.text,
        source: s?.source ?? "",
        topic: s?.topic ?? "world",
        url: postHref(p),
        image: s?.image,
        publishedAt: p.publishAt ?? p.postedAt,
        coverage: 0,
        comment: p.comment,
        sourceUrl: s?.url,
      };
    });
}

/** Search words: lowercase, accents and punctuation removed. */
const norm = (t: string) =>
  t
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Every word of the query must appear (as the start of a word) in the headline, summary, outlet or comment. */
export function searchItems<T extends Pick<FeedItem, "title" | "summary" | "source" | "comment">>(items: T[], query: string): T[] {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length) return items;
  return items.filter((i) => {
    const hay = ` ${norm(`${i.title} ${i.summary} ${i.source} ${i.comment ?? ""}`)}`;
    return words.every((w) => hay.includes(` ${w}`));
  });
}

/** Keep only these topics (none given = all). */
export const inTopics = <T extends Pick<FeedItem, "topic">>(items: T[], topics?: TopicId[] | null) =>
  topics?.length ? items.filter((i) => topics.includes(i.topic)) : items;

export interface Leader<T> {
  item: T;
  clicks: number;
  views: number;
}

/**
 * Most read: opens of the original article count 3, views (card on screen) 1. Items nobody has opened yet are filled
 * in from the most talked-about stories, so the board is never empty on a quiet day.
 */
export function leaderboard<T extends FeedItem>(items: T[], counts: Map<string, { clicks: number; views: number }>, size = 5): Leader<T>[] {
  const score = (i: T) => {
    const c = counts.get(i.id);
    return c ? c.clicks * 3 + c.views : 0;
  };
  const read = items.filter((i) => score(i) > 0).sort((a, b) => score(b) - score(a));
  const filler = items.filter((i) => i.kind === "story" && score(i) === 0).sort((a, b) => b.coverage - a.coverage || b.publishedAt.localeCompare(a.publishedAt));
  return [...read, ...filler].slice(0, size).map((item) => ({ item, clicks: counts.get(item.id)?.clicks ?? 0, views: counts.get(item.id)?.views ?? 0 }));
}
