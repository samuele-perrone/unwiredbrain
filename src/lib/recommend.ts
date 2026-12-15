import { headlineWords } from "./ingest";
import type { FeedItem, ItemSnapshot } from "./feed";
import type { TopicId } from "./types";

/**
 * "For you" ranking. Each person's likes, dislikes and stars build a small profile (headline words, topics, outlets);
 * every story scores on freshness + how close it is to that profile + how popular it is. Stars count three times a
 * like, so stories related to starred ones rise to the top. Disliked stories leave the feed. Pure and unit tested.
 */

export interface Reaction {
  itemId: string;
  /** 1 = like, -1 = dislike, 0 = neither */
  vote: -1 | 0 | 1;
  starred: boolean;
  item: ItemSnapshot;
}

export interface Profile {
  words: Map<string, number>;
  topics: Map<TopicId, number>;
  sources: Map<string, number>;
  starred: { id: string; title: string; words: Set<string> }[];
  hidden: Set<string>;
  size: number;
}

const STAR = 3;
const LIKE = 1;
const DISLIKE = -1.5;

const add = <K>(m: Map<K, number>, k: K, v: number) => m.set(k, (m.get(k) ?? 0) + v);

export function buildProfile(reactions: Reaction[]): Profile {
  const p: Profile = { words: new Map(), topics: new Map(), sources: new Map(), starred: [], hidden: new Set(), size: 0 };
  for (const r of reactions) {
    const weight = (r.starred ? STAR : 0) + (r.vote === 1 ? LIKE : r.vote === -1 ? DISLIKE : 0);
    if (r.vote === -1) p.hidden.add(r.itemId);
    if (!weight) continue;
    p.size++;
    const words = headlineWords(r.item.title);
    for (const w of words) add(p.words, w, weight);
    add(p.topics, r.item.topic, weight);
    if (r.item.source) add(p.sources, r.item.source, weight / 2);
    if (r.starred) p.starred.push({ id: r.itemId, title: r.item.title, words });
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

/** Clicks and views over the last day, per item id (leaderboard data). */
export type Popularity = Map<string, number>;

export function rankForYou<T extends FeedItem>(items: T[], profile: Profile, popularity: Popularity = new Map(), now = Date.now()): Ranked<T>[] {
  const topMax = max(profile.topics);
  const srcMax = max(profile.sources);
  const popMax = Math.max(1, ...popularity.values());
  return items
    .filter((i) => !profile.hidden.has(i.id))
    .map((item) => {
      const ageH = Math.max(0, (now - Date.parse(item.publishedAt)) / 3600e3);
      const fresh = Math.exp(-ageH / 18); // 1 now, ~0.26 after a day
      const words = headlineWords(item.title);
      let affinity = 0;
      for (const w of words) affinity += profile.words.get(w) ?? 0;
      affinity /= Math.sqrt(Math.max(1, words.size)) * 3;
      const topic = (profile.topics.get(item.topic) ?? 0) / topMax;
      const source = (profile.sources.get(item.source) ?? 0) / srcMax;
      const popular = (popularity.get(item.id) ?? 0) / popMax;
      const talkedAbout = Math.min(item.coverage, 6) / 6;
      // A story that shares two or more key words with a starred one is "related" and gets a clear lift.
      const star = profile.starred.find((s) => s.id !== item.id && [...words].filter((w) => s.words.has(w)).length >= 2);
      const score =
        fresh * 1.2 +
        Math.max(-1, Math.min(2, affinity)) +
        topic * 0.6 +
        source * 0.2 +
        popular * 0.4 +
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
