import { headlineWords } from "./ingest";
import type { FeedItem, ItemSnapshot } from "./feed";
import type { TopicId } from "./types";

/**
 * "For you" ranking. Only stars shape it: likes and dislikes are reactions (shown on the cards) and never move or
 * hide stories. And stars don't act straight away: a star counts from the next news fetch after it was made, so the
 * feed only reorders when new news arrives (every 6 hours), not while someone is reading. Pure and unit tested.
 */

export interface Reaction {
  itemId: string;
  /** 1 = like, -1 = dislike, 0 = neither */
  vote: -1 | 0 | 1;
  starred: boolean;
  /** When the star was added (ISO). */
  starredAt?: string;
  item: ItemSnapshot;
}

export interface Profile {
  words: Map<string, number>;
  topics: Map<TopicId, number>;
  sources: Map<string, number>;
  starred: { id: string; title: string; words: Set<string> }[];
  size: number;
}

const add = <K>(m: Map<K, number>, k: K, v: number) => m.set(k, (m.get(k) ?? 0) + v);

/**
 * The reader's profile from their stars made before `lastFetch` (the last news fetch). Stars made after it wait for
 * the next fetch. Without a fetch time (local tests) every star counts.
 */
export function buildProfile(reactions: Reaction[], lastFetch?: string): Profile {
  const p: Profile = { words: new Map(), topics: new Map(), sources: new Map(), starred: [], size: 0 };
  const cutoff = lastFetch ? Date.parse(lastFetch) : Infinity;
  for (const r of reactions) {
    if (!r.starred) continue;
    if (r.starredAt && Date.parse(r.starredAt) > cutoff) continue;
    p.size++;
    const words = headlineWords(r.item.title);
    for (const w of words) add(p.words, w, 1);
    add(p.topics, r.item.topic, 1);
    if (r.item.source) add(p.sources, r.item.source, 0.5);
    p.starred.push({ id: r.itemId, title: r.item.title, words });
  }
  return p;
}

export interface Ranked<T> {
  item: T;
  score: number;
  /** Shown on the card, e.g. "Related to a story you starred". */
  reason?: string;
}

const max = (m: Map<unknown, number>) => Math.max(1, ...[...m.values()].map(Math.abs));

export function rankForYou<T extends FeedItem>(items: T[], profile: Profile, now = Date.now()): Ranked<T>[] {
  const topMax = max(profile.topics);
  const srcMax = max(profile.sources);
  return items
    .map((item) => {
      const ageH = Math.max(0, (now - Date.parse(item.publishedAt)) / 3600e3);
      const fresh = Math.exp(-ageH / 18); // 1 now, ~0.26 after a day
      const words = headlineWords(item.title);
      let affinity = 0;
      for (const w of words) affinity += profile.words.get(w) ?? 0;
      affinity /= Math.sqrt(Math.max(1, words.size));
      const topic = (profile.topics.get(item.topic) ?? 0) / topMax;
      const source = (profile.sources.get(item.source) ?? 0) / srcMax;
      const talkedAbout = Math.min(item.coverage, 6) / 6;
      // A story that shares two or more key words with a starred one is "related" and gets a clear lift.
      const star = profile.starred.find((s) => s.id !== item.id && [...words].filter((w) => s.words.has(w)).length >= 2);
      const score =
        fresh * 1.2 +
        Math.min(2, affinity) +
        topic * 0.6 +
        source * 0.2 +
        talkedAbout * 0.4 +
        (item.uk ? 0.1 : 0) +
        (item.kind === "take" ? 0.3 : 0) +
        (star ? 1.2 : 0);
      return { item, score, ...(star ? { reason: "Related to a story you starred" } : {}) };
    })
    .sort((a, b) => b.score - a.score || b.item.publishedAt.localeCompare(a.item.publishedAt));
}

/**
 * The first-visit swipe deck: the most talked-about story in each topic, so people's first likes and dislikes
 * tell the feed which subjects they care about.
 */
export function swipeDeck<T extends FeedItem>(items: T[], size = 10): T[] {
  const stories = items.filter((i) => i.kind === "story");
  const best = new Map<TopicId, T>();
  for (const s of [...stories].sort((a, b) => b.coverage - a.coverage || Number(!!b.image) - Number(!!a.image) || b.publishedAt.localeCompare(a.publishedAt)))
    if (!best.has(s.topic)) best.set(s.topic, s);
  const deck = [...best.values()];
  for (const s of stories) {
    if (deck.length >= size) break;
    if (!deck.includes(s)) deck.push(s);
  }
  return deck.slice(0, size);
}
