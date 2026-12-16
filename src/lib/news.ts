import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readPublic } from "./store";
import { clusterStories, takeItems, type FeedItem } from "./feed";

/** Cache tag for the shared news list: the ingest job and the studio refresh it when news or takes change. */
export const NEWS_TAG = "news";

/** Every feed item (deduplicated stories + Sam's takes), newest first. */
export async function allItems(): Promise<FeedItem[]> {
  return (await loadFeed()).items;
}

/**
 * The feed items plus when news was last fetched (stars count from the fetch after they were made). The same for every
 * reader, so it's built once and kept in memory: refreshed when the news fetch or the studio changes it (NEWS_TAG),
 * and at least every 5 minutes. Per-reader data (likes, stars, topics) is added on top at request time.
 */
export async function loadFeed(): Promise<{ items: FeedItem[]; lastIngestAt?: string }> {
  "use cache";
  cacheTag(NEWS_TAG);
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const { stories, posts, lastIngestAt } = await readPublic({ cached: true });
  const items = [...takeItems(posts, stories), ...clusterStories(stories)].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return { items, ...(lastIngestAt ? { lastIngestAt } : {}) };
}
