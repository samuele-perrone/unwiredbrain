import { describe, expect, it } from "vitest";
import { tonight } from "@/lib/ingest";
import type { Story, TopicId } from "@/lib/types";

let n = 0;
const story = (topic: TopicId, source: string, title: string, hoursAgo = 1): Story => ({
  id: `s${n++}`,
  url: `https://example.com/${n}`,
  title,
  source,
  topic,
  summary: "",
  publishedAt: new Date(Date.parse("2026-12-03T12:00:00Z") - hoursAgo * 3600e3).toISOString(),
  addedAt: "2026-12-03T12:00:00Z",
  status: "new",
});

describe("tonight's list", () => {
  it("caps each outlet at 2 stories", () => {
    const list = tonight(Array.from({ length: 10 }, (_, i) => story("ai", "The Verge", `Unique headline number ${i}`, i)));
    expect(list.filter((s) => s.source === "The Verge")).toHaveLength(2);
  });
  it("alternates topics", () => {
    const list = tonight([story("ai", "A", "Alpha one"), story("ai", "B", "Alpha two"), story("world", "C", "World one"), story("world", "D", "World two")]);
    expect(list.slice(0, 2).map((s) => s.topic).sort()).toEqual(["ai", "world"]);
  });
  it("puts stories covered by several outlets first", () => {
    const list = tonight([
      story("ai", "Solo", "Quiet story about gardening robots", 0),
      story("ai", "Outlet A", "Nvidia chief Jensen Huang faces Senate hearing over China", 5),
      story("markets", "Outlet B", "Jensen Huang Nvidia Senate hearing China chips", 5),
      story("world", "Outlet C", "Senate grills Nvidia Huang on China", 5),
    ]);
    expect(list[0].title).toMatch(/Nvidia/);
  });
  it("ignores stories already handled", () => {
    expect(tonight([{ ...story("ai", "A", "Done"), status: "skipped" }])).toHaveLength(0);
  });
  it("never returns more than the limit", () => {
    const many = Array.from({ length: 80 }, (_, i) => story((["ai", "world", "music", "apps", "markets", "science"] as TopicId[])[i % 6], `Outlet ${i}`, `Headline ${i} zebra`, i));
    expect(tonight(many)).toHaveLength(24);
  });
});
