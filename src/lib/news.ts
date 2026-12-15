import "server-only";
import { readPublic } from "./store";
import { clusterStories, takeItems, type FeedItem } from "./feed";

let memo: { key: string; at: number; items: FeedItem[]; lastIngestAt?: string } | null = null;

/**
 * Every feed item (deduplicated stories + Sam's takes), newest first. Grouping ~1,000 headlines takes a moment, so the
 * result is kept per server instance until new stories or posts arrive (or 10 minutes pass).
 */
export async function allItems(): Promise<FeedItem[]> {
  return (await loadFeed()).items;
}

/** The feed items plus when news was last fetched (stars count from the fetch after they were made). */
export async function loadFeed(): Promise<{ items: FeedItem[]; lastIngestAt?: string }> {
  const { stories, posts, lastIngestAt } = await readPublic();
  // Includes how many stories have pictures, so a picture backfill shows without waiting for the 10 minutes.
  const key = `${lastIngestAt}|${stories.length}|${stories.filter((s) => s.photo !== undefined).length}|${posts.length}|${posts.map((p) => p.editedAt ?? p.postedAt).join()}`;
  if (memo && memo.key === key && Date.now() - memo.at < 600_000) return memo;
  const items = [...takeItems(posts, stories), ...clusterStories(stories)].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  memo = { key, at: Date.now(), items, lastIngestAt };
  return memo;
}
