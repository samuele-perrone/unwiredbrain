import { describe, expect, it } from "vitest";
import { headlineWords, nameWords, sameStory, tonight } from "@/lib/ingest";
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
    const subjects = ["robots", "chips", "phones", "cameras", "drones", "batteries", "browsers", "satellites", "keyboards", "routers"];
    const list = tonight(subjects.map((w, i) => story("ai", "The Verge", `Everything to know about ${w}`, i)));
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
  it("shows a story covered by several outlets only once", () => {
    const list = tonight([
      story("world", "CNBC", "Trump names Michael Waltz as White House press secretary"),
      story("world", "Sky News", "Trump names Mike Waltz as White House press secretary"),
      story("world", "France 24", "Trump appoints UN Ambassador Mike Waltz as White House press secretary"),
      story("world", "BBC News", "US Ambassador to UN Mike Waltz named as new White House press secretary"),
      story("world", "DW", "Fire kills five at Russia's main nuclear weapons research centre"),
    ]);
    expect(list.filter((s) => /Waltz/.test(s.title))).toHaveLength(1);
    expect(list).toHaveLength(2);
  });
  it("shows one story per subject even when outlets take different angles", () => {
    const list = tonight([
      story("ai", "CNBC", "Sen. Kevin Cramer says Nvidia CEO Jensen Huang is ‘too cozy’ with China"),
      story("ai", "Al Jazeera", "Trump defends Jensen Huang after Senate grilling"),
      story("ai", "Wired", "The Jensen Huang Scandal Has Only Gotten Worse"),
      story("world", "BBC News", "Pilot rescued after US fighter jet downed in Strait of Hormuz"),
      story("world", "DW", "Why are attacks intensifying in the Strait of Hormuz and what’s next?"),
    ]);
    expect(list.filter((s) => /Huang/.test(s.title))).toHaveLength(1);
    expect(list.filter((s) => /Hormuz/.test(s.title))).toHaveLength(1);
  });
  it("keeps different stories that share broad names like Trump or Apple", () => {
    const list = tonight([
      story("world", "BBC News", "Trump pardons singer Billie Holiday"),
      story("world", "Sky News", "Trump names Mike Waltz as press secretary"),
      story("apps", "9to5Mac", "Apple raises AppleCare prices for Macs"),
      story("apps", "MacRumors", "Apple TV gets BBC iPlayer in 4K"),
    ]);
    expect(list).toHaveLength(4);
  });
  it("hides other outlets' versions of a story already handled", () => {
    const list = tonight([
      { ...story("world", "Sky News", "Ex-Trump adviser John Bolton sentenced to six months in prison"), status: "commented" },
      story("world", "Al Jazeera", "Trump ex-national security adviser Bolton sentenced to six months in prison"),
      story("world", "DW", "Venezuela opposition figure González returns home from exile"),
    ]);
    expect(list.map((s) => s.source)).toEqual(["DW"]);
  });
});

describe("choosing which outlet's version to show", () => {
  it("prefers a reliable free outlet over a paywalled one", () => {
    const list = tonight([
      story("world", "The New York Times", "Fire at a Top Russian Nuclear Weapons Center Kills 5, Officials Say", 0),
      story("world", "Euronews", "Fire kills five at Russia's main nuclear weapons research centre", 3),
      story("world", "Billboard", "Fire kills five at Russian nuclear weapons research centre, officials say", 2),
    ]);
    expect(list.map((s) => s.source)).toEqual(["Euronews"]);
  });
  it("falls back to the next best outlet when the best one has used its 2 slots", () => {
    const list = tonight([
      // Two bigger stories (more outlets) take BBC's 2 slots first.
      ...["BBC News", "Wired", "MarketWatch", "Insurance Times"].map((o) => story("world", o, "Pilot rescued after jet downed in Strait of Hormuz", 0)),
      ...["BBC News", "Wired", "MarketWatch", "Insurance Times"].map((o) => story("world", o, "Venezuela opposition leader Edmundo González returns from exile", 0)),
      story("world", "BBC News", "Fire kills five at Russian nuclear research centre", 1),
      story("world", "Sky News", "Five die in fire at Russia's nuclear research centre", 2),
      story("world", "The New York Times", "Fire at Russian nuclear research centre kills five", 2),
    ]);
    expect(list.filter((s) => /nuclear/.test(s.title)).map((s) => s.source)).toEqual(["Sky News"]);
  });
  it("knows which outlets are paywalled", async () => {
    const { sourceTier } = await import("@/lib/sources");
    expect(sourceTier("The New York Times")).toBe(0);
    expect(sourceTier("BBC News")).toBeGreaterThan(sourceTier("CNBC"));
    expect(sourceTier("Some new blog")).toBe(1);
  });
});

describe("matching headlines", () => {
  it("treats words outlets swap for one another as the same", () => {
    expect(sameStory(headlineWords("Bitcoin plunges to two-year low on quantum fears"), headlineWords("Bitcoin crashes to two-year low on quantum fears"))).toBe(true);
  });
  it("never lets a reworded copy of a story on the list in later", () => {
    const list = tonight([
      story("apps", "TechCrunch", "YouTube TV base plan price increasing by $7 to $90", 0),
      story("apps", "Android Police", "YouTube TV latest $7 price hike pushes base plan past $90", 1),
      story("apps", "MacRumors", "YouTube TV price hike: base plan now nearly $90", 2),
    ]);
    expect(list).toHaveLength(1);
  });
  it("ignores case, possessives, plurals, filler words and years", () => {
    expect([...headlineWords("Apple’s 2026 App Store Awards: here are the winners")].sort()).toEqual(["app", "apple", "award", "store", "winner"]);
  });
  it("needs 3+ telling words in common", () => {
    expect(sameStory(headlineWords("YouTube TV base plan now costs $90"), headlineWords("YouTube TV price climbs to $90 a month"))).toBe(false);
    expect(sameStory(headlineWords("Fire at Russian nuclear centre kills five"), headlineWords("Five die in fire at Russia's nuclear research centre"))).toBe(true);
  });
  it("learns names from sentence-case headlines, not Title Case ones", () => {
    const names = nameWords(["Trump defends Jensen Huang after hearing", "Senators Grill Every Single Word In This Headline"]);
    expect(names.has("jensen") && names.has("huang")).toBe(true);
    expect(names.has("grill") || names.has("headline") || names.has("trump")).toBe(false);
  });
});
