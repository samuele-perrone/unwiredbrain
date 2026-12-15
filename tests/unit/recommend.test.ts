import { describe, expect, it } from "vitest";
import { buildProfile, rankForYou, swipeDeck, type Reaction } from "@/lib/recommend";
import { snapshot, type FeedItem } from "@/lib/feed";
import type { TopicId } from "@/lib/types";

let n = 0;
const item = (title: string, topic: TopicId = "world", hoursAgo = 2, extra: Partial<FeedItem> = {}): FeedItem => ({
  id: `i${n++}`,
  kind: "story",
  title,
  summary: "",
  source: "BBC News",
  topic,
  url: `https://example.com/${n}`,
  image: "https://example.com/i.jpg",
  publishedAt: new Date(Date.now() - hoursAgo * 3600e3).toISOString(),
  coverage: 0,
  ...extra,
});
const reaction = (i: FeedItem, vote: Reaction["vote"], starred = false): Reaction => ({ itemId: i.id, vote, starred, item: snapshot(i) });

describe("For you", () => {
  it("with no likes yet, newer and more talked-about stories come first", () => {
    const old = item("Quiet old story", "world", 30);
    const fresh = item("Fresh story", "world", 1);
    const big = item("Big story everyone covers", "world", 3, { coverage: 6 });
    const ranked = rankForYou([old, fresh, big], buildProfile([]));
    expect(ranked.at(-1)!.item).toBe(old);
    expect(ranked[0].item).toBe(big);
  });

  it("stories related to a starred one rise to the top, with a reason", () => {
    const starred = item("Nvidia unveils Blackwell chips for data centres", "ai", 20);
    const related = item("Nvidia Blackwell chips sell out", "markets", 10);
    const other = item("Local council approves new park", "uk", 1);
    const ranked = rankForYou([other, related], buildProfile([reaction(starred, 0, true)]));
    expect(ranked[0].item).toBe(related);
    expect(ranked[0].reason).toBe("Related to a story you starred");
    expect(ranked[1].reason).toBeUndefined();
  });

  it("liked topics rank higher; disliked stories leave the feed", () => {
    const liked = item("Band wins Grammy", "music", 20);
    const disliked = item("Football transfer rumours", "sport", 1);
    const music = item("Singer releases album", "music", 6);
    const sport = item("Match report from Saturday", "sport", 6);
    const ranked = rankForYou([music, sport, disliked], buildProfile([reaction(liked, 1), reaction(disliked, -1)]));
    expect(ranked.map((r) => r.item)).not.toContain(disliked);
    expect(ranked[0].item).toBe(music);
  });

  it("a star weighs more than a like", () => {
    const p = buildProfile([reaction(item("Mars rover finds water", "science"), 1), reaction(item("Bitcoin price record", "markets"), 0, true)]);
    expect(p.topics.get("markets")!).toBeGreaterThan(p.topics.get("science")!);
  });

  it("popular stories (reads + views) get a lift", () => {
    const a = item("Story A about ferries", "world", 5);
    const b = item("Story B about trains", "world", 5);
    const ranked = rankForYou([a, b], buildProfile([]), new Map([[b.id, 40]]));
    expect(ranked[0].item).toBe(b);
  });
});

describe("the first-visit swipe deck", () => {
  it("starts with the most talked-about story in each topic, then fills up", () => {
    const items = [
      item("World small", "world", 1, { coverage: 1 }),
      item("World big", "world", 1, { coverage: 5 }),
      item("Music big", "music", 1, { coverage: 3 }),
      item("AI one", "ai", 1),
      item("Take", "ai", 1, { kind: "take" }),
    ];
    const deck = swipeDeck(items, 4);
    expect(deck.slice(0, 3).map((d) => d.title)).toEqual(["World big", "Music big", "AI one"]);
    expect(deck).toHaveLength(4);
    expect(deck.some((d) => d.kind === "take")).toBe(false);
  });
});
