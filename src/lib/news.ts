import "server-only";
import { readPublic } from "./store";
import { clusterStories, takeItems, type FeedItem } from "./feed";

let memo: { key: string; at: number; items: FeedItem[] } | null = null;

/**
 * Every feed item (deduplicated stories + Sam's takes), newest first. Grouping ~1,000 headlines takes a moment, so the
 * result is kept per server instance until new stories or posts arrive (or 10 minutes pass).
 */
export async function allItems(): Promise<FeedItem[]> {
  const { stories, posts, lastIngestAt } = await readPublic();
  const key = `${lastIngestAt}|${stories.length}|${posts.length}|${posts.map((p) => p.editedAt ?? p.postedAt).join()}`;
  if (memo && memo.key === key && Date.now() - memo.at < 600_000) return memo.items;
  const items = [...takeItems(posts, stories), ...clusterStories(stories)].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  memo = { key, at: Date.now(), items };
  return items;
}
