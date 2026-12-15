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
  const fetchedAt = new Date(Date.now() - 3600e3).toISOString(); // last news fetch: an hour ago
  const before = new Date(Date.now() - 5 * 3600e3).toISOString();
  const after = new Date().toISOString();

  it("with no stars, newer and more talked-about stories come first", () => {
    const old = item("Quiet old story", "world", 30);
    const fresh = item("Fresh story", "world", 1);
    const big = item("Big story everyone covers", "world", 3, { coverage: 6 });
    const ranked = rankForYou([old, fresh, big], buildProfile([], fetchedAt));
    expect(ranked.at(-1)!.item).toBe(old);
    expect(ranked[0].item).toBe(big);
  });

  it("stories related to a star made before the last fetch rise to the top, with a reason", () => {
    const starred = item("Nvidia unveils Blackwell chips for data centres", "ai", 20);
    const related = item("Nvidia Blackwell chips sell out", "markets", 10);
    const other = item("Local council approves new park", "uk", 1);
    const ranked = rankForYou([other, related], buildProfile([{ ...reaction(starred, 0, true), starredAt: before }], fetchedAt));
    expect(ranked[0].item).toBe(related);
    expect(ranked[0].reason).toBe("Related to a story you starred");
    expect(ranked[1].reason).toBeUndefined();
  });

  it("a star made after the last fetch waits for the next one (no reordering while reading)", () => {
    const starred = item("Nvidia unveils Blackwell chips for data centres", "ai", 20);
    const related = item("Nvidia Blackwell chips sell out", "markets", 10);
    const other = item("Local council approves new park", "uk", 1);
    const stars = [{ ...reaction(starred, 0, true), starredAt: after }];
    expect(rankForYou([other, related], buildProfile(stars, fetchedAt))[0].item).toBe(other);
    // after the next fetch it counts
    expect(rankForYou([other, related], buildProfile(stars, new Date(Date.now() + 60e3).toISOString()))[0].item).toBe(related);
  });

  it("likes and dislikes never move or hide stories", () => {
    const a = item("Band wins Grammy", "music", 6);
    const b = item("Football transfer rumours", "sport", 6);
    const none = rankForYou([a, b], buildProfile([], fetchedAt)).map((r) => r.item);
    const reacted = rankForYou([a, b], buildProfile([{ ...reaction(a, -1), starredAt: before }, { ...reaction(b, 1), starredAt: before }], fetchedAt)).map((r) => r.item);
    expect(reacted).toEqual(none);
    expect(reacted).toHaveLength(2);
  });

  it("starred topics rank higher", () => {
    const music = item("Singer releases album", "music", 6);
    const sport = item("Match report from Saturday", "sport", 6);
    const ranked = rankForYou([sport, music], buildProfile([{ ...reaction(item("Band wins Grammy", "music", 20), 0, true), starredAt: before }], fetchedAt));
    expect(ranked[0].item).toBe(music);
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
