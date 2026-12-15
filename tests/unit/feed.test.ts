import { describe, expect, it } from "vitest";
import { clusterStories, inTopics, leaderboard, searchItems, snapshot, takeItems, type FeedItem } from "@/lib/feed";
import type { Post, Story, TopicId } from "@/lib/types";

let n = 0;
const story = (topic: TopicId, source: string, title: string, hoursAgo = 1, extra: Partial<Story> = {}): Story => ({
  id: `s${n++}`,
  url: `https://example.com/${n}`,
  title,
  source,
  topic,
  summary: "A summary that is long enough to count as a real one for the card.",
  publishedAt: new Date(Date.now() - hoursAgo * 3600e3).toISOString(),
  addedAt: new Date().toISOString(),
  status: "new",
  ...extra,
});

describe("the public feed", () => {
  it("shows a story covered by several outlets once, from the most reliable free outlet", () => {
    const items = clusterStories([
      story("world", "New York Times", "Trump names Mike Waltz as White House press secretary"),
      story("world", "BBC News", "US Ambassador to UN Mike Waltz named as new White House press secretary"),
      story("world", "Sky News", "Trump names Mike Waltz as White House press secretary today"),
      story("music", "NME", "Band announces farewell tour dates"),
    ]);
    const waltz = items.filter((i) => /Waltz/.test(i.title));
    expect(waltz).toHaveLength(1);
    expect(waltz[0].source).toBe("BBC News");
    expect(waltz[0].coverage).toBe(2);
    expect(items).toHaveLength(2);
  });

  it("files a story under the topic most outlets use", () => {
    const [g20] = clusterStories([
      story("science", "The Guardian", "Trump to host day two of G20 summit in Miami"),
      story("world", "BBC News", "Trump hosts G20 summit day two in Miami"),
      story("world", "Sky News", "G20 summit Miami: Trump hosts day two"),
    ]);
    expect(g20.topic).toBe("world");
  });

  it("includes stories Sam skipped in the studio (the public feed ignores studio status)", () => {
    expect(clusterStories([story("ai", "BBC News", "Robots learn to fold laundry", 1, { status: "skipped" })])).toHaveLength(1);
  });

  it("lists newest first and keeps only the last few days when there's enough news", () => {
    const words = "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu".split(" ");
    const fresh = Array.from({ length: 45 }, (_, i) => story("world", `Outlet ${i}`, `${words[i % 26]} ${words[(i * 7 + 3) % 26]}${i} report`, i));
    const old = story("world", "BBC News", "Ancient story about llamas", 24 * 10);
    const items = clusterStories([old, ...fresh]);
    expect(items.some((i) => i.title.includes("llamas"))).toBe(false);
    expect(Date.parse(items[0].publishedAt)).toBeGreaterThan(Date.parse(items[1].publishedAt));
  });

  it("falls back to the newest stories when it's been quiet", () => {
    expect(clusterStories([story("world", "BBC News", "Ancient story about llamas", 24 * 10)])).toHaveLength(1);
  });

  it("search matches every word, at the start of words, ignoring case and accents", () => {
    const items = clusterStories([
      story("music", "NME", "Beyoncé announces UK stadium tour"),
      story("ai", "BBC News", "Apple unveils new chips"),
      story("world", "BBC News", "Pineapple harvest fails"),
    ]);
    expect(searchItems(items, "beyonce TOUR").map((i) => i.source)).toEqual(["NME"]);
    expect(searchItems(items, "apple").map((i) => i.title)).toEqual(["Apple unveils new chips"]);
    expect(searchItems(items, "nme").map((i) => i.source)).toEqual(["NME"]);
    expect(searchItems(items, "  ")).toHaveLength(3);
  });

  it("filters by topic (none chosen = all)", () => {
    const items = clusterStories([story("music", "NME", "Song one"), story("ai", "BBC News", "Chip two")]);
    expect(inTopics(items, ["music"]).map((i) => i.topic)).toEqual(["music"]);
    expect(inTopics(items, null)).toHaveLength(2);
    expect(inTopics(items, [])).toHaveLength(2);
  });

  it("shows Sam's live takes, not scheduled ones", () => {
    const s = story("ai", "BBC News", "Chip news");
    const post = (id: string, daysAgo: number, publishAt?: string): Post => ({
      id, storyId: s.id, platform: "site", text: "Body", headline: `Take ${id}`, slug: `take-${id}`, comment: "My view",
      postedAt: new Date(Date.now() - daysAgo * 864e5).toISOString(), publishAt,
    });
    const takes = takeItems([post("a", 1), post("b", 30), post("c", 0, new Date(Date.now() + 864e5).toISOString()), { ...post("x", 0), platform: "x" }], [s]);
    expect(takes.map((t) => t.id)).toEqual(["take:a", "take:b"]); // last week, or at least the 3 newest
    expect(takes[0]).toMatchObject({ kind: "take", url: "/takes/take-a", comment: "My view", sourceUrl: s.url, topic: "ai" });
  });

  it("snapshots keep what the starred list needs, not the whole story", () => {
    const [item] = clusterStories([story("ai", "BBC News", "Chip news", 1, { summary: "x".repeat(900) })]);
    const snap = snapshot(item);
    expect(snap.summary.length).toBeLessThanOrEqual(201); // teaser only (lib/rights.ts)
    expect(snap).not.toHaveProperty("coverage");
  });
});

describe("the leaderboard", () => {
  const item = (id: string, coverage = 0): FeedItem => ({
    id, kind: "story", title: id, summary: "", source: "BBC News", topic: "world", url: `https://e.com/${id}`, publishedAt: new Date().toISOString(), coverage,
  });
  it("ranks by reads (3 points) and views (1 point)", () => {
    const board = leaderboard([item("a"), item("b"), item("c")], new Map([["a", { clicks: 0, views: 5 }], ["b", { clicks: 2, views: 0 }]]));
    expect(board.map((l) => l.item.id)).toEqual(["b", "a", "c"]);
    expect(board[0]).toMatchObject({ clicks: 2, views: 0 });
  });
  it("fills up with the most talked-about stories on a quiet day", () => {
    const board = leaderboard([item("a", 1), item("b", 5), item("c", 3)], new Map(), 2);
    expect(board.map((l) => l.item.id)).toEqual(["b", "c"]);
  });
});
