import { describe, expect, it } from "vitest";
import { headlineWords, isNews, isUKStory, latest, nameWords, sameStory } from "@/lib/ingest";
import type { Story, TopicId } from "@/lib/types";

let n = 0;
const story = (topic: TopicId, source: string, title: string, hoursAgo = 1): Story => ({
  id: `s${n++}`,
  url: `https://example.com/${n}`,
  title,
  source,
  topic,
  summary: "",
  publishedAt: new Date(Date.now() - hoursAgo * 3600e3).toISOString(),
  addedAt: new Date().toISOString(),
  status: "new",
});

describe("the news list", () => {
  it("caps each outlet at 2 stories", () => {
    const subjects = ["robots", "chips", "phones", "cameras", "drones", "batteries", "browsers", "satellites", "keyboards", "routers"];
    const list = latest(subjects.map((w, i) => story("ai", "The Verge", `Everything to know about ${w}`, i)));
    expect(list.filter((s) => s.source === "The Verge")).toHaveLength(2);
  });
  it("alternates topics", () => {
    const list = latest([story("ai", "A", "Alpha one"), story("ai", "B", "Alpha two"), story("world", "C", "World one"), story("world", "D", "World two")]);
    expect(list.slice(0, 2).map((s) => s.topic).sort()).toEqual(["ai", "world"]);
  });
  it("puts stories covered by several outlets first", () => {
    const list = latest([
      story("ai", "Solo", "Quiet story about gardening robots", 0),
      story("ai", "Outlet A", "Nvidia chief Jensen Huang faces Senate hearing over China", 5),
      story("markets", "Outlet B", "Jensen Huang Nvidia Senate hearing China chips", 5),
      story("world", "Outlet C", "Senate grills Nvidia Huang on China", 5),
    ]);
    expect(list[0].title).toMatch(/Nvidia/);
  });
  it("ignores stories already handled", () => {
    expect(latest([{ ...story("ai", "A", "Done"), status: "skipped" }])).toHaveLength(0);
  });
  it("never returns more than the limit", () => {
    const many = Array.from({ length: 120 }, (_, i) => story((["ai", "world", "music", "apps", "markets", "science"] as TopicId[])[i % 6], `Outlet ${i}`, `Headline ${i} zebra`, i));
    expect(latest(many)).toHaveLength(40);
    expect(latest(many, { limit: 24 })).toHaveLength(24);
  });
  it("shows a story covered by several outlets only once", () => {
    const list = latest([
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
    const list = latest([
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
    const list = latest([
      story("world", "BBC News", "Trump pardons singer Billie Holiday"),
      story("world", "Sky News", "Trump names Mike Waltz as press secretary"),
      story("apps", "9to5Mac", "Apple raises AppleCare prices for Macs"),
      story("apps", "MacRumors", "Apple TV gets BBC iPlayer in 4K"),
    ]);
    expect(list).toHaveLength(4);
  });
  it("hides other outlets' versions of a story already handled", () => {
    const list = latest([
      { ...story("world", "Sky News", "Ex-Trump adviser John Bolton sentenced to six months in prison"), status: "commented" },
      story("world", "Al Jazeera", "Trump ex-national security adviser Bolton sentenced to six months in prison"),
      story("world", "DW", "Venezuela opposition figure González returns home from exile"),
    ]);
    expect(list.map((s) => s.source)).toEqual(["DW"]);
  });
});

describe("filters and windows", () => {
  it("shows one category on its own, with more per outlet", () => {
    const subjects = ["striker", "keeper", "derby", "transfer", "manager", "final"];
    const list = latest([...subjects.map((w, i) => story("sport", "BBC News", `${w} news from the weekend games`, i)), story("world", "DW", "Gambia votes today")], { topic: "sport" });
    expect(list.every((s) => s.topic === "sport")).toBe(true);
    expect(list).toHaveLength(4);
  });
  it("hides other versions of a story posted to the website in the last 3 days", () => {
    const old = { ...story("world", "Sky News", "Ex-Trump adviser John Bolton sentenced to six months in prison"), status: "posted" as const, addedAt: "2026-01-01T00:00:00Z" };
    const fresh = story("world", "Al Jazeera", "Trump ex-national security adviser Bolton sentenced to six months in prison");
    const post = { id: "p1", storyId: old.id, platform: "site" as const, text: "", comment: "", postedAt: new Date().toISOString() };
    expect(latest([old, fresh], { posts: [post] })).toHaveLength(0);
    expect(latest([old, fresh], { posts: [{ ...post, postedAt: "2026-01-01T00:00:00Z" }] })).toHaveLength(1);
  });
  it("prefers stories from the last 36 hours when there are enough", () => {
    const recent = Array.from({ length: 5 }, (_, i) => story("world", `Outlet ${i}`, `Recent story number ${["alpha", "bravo", "charlie", "delta", "echo"][i]} unfolds`, 2));
    const stale = story("world", "Old Outlet", "Stale story from three days back", 72);
    expect(latest([...recent, stale], { limit: 5 }).map((s) => s.source)).not.toContain("Old Outlet");
    expect(latest([stale], { limit: 5 })).toHaveLength(1);
  });
});

describe("choosing which outlet's version to show", () => {
  it("prefers a reliable free outlet over a paywalled one", () => {
    const list = latest([
      story("world", "The New York Times", "Fire at a Top Russian Nuclear Weapons Center Kills 5, Officials Say", 0),
      story("world", "Euronews", "Fire kills five at Russia's main nuclear weapons research centre", 3),
      story("world", "Billboard", "Fire kills five at Russian nuclear weapons research centre, officials say", 2),
    ]);
    expect(list.map((s) => s.source)).toEqual(["Euronews"]);
  });
  it("falls back to the next best outlet when the best one has used its 2 slots", () => {
    const list = latest([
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

describe("UK first", () => {
  it("spots UK stories by feed or headline, without false hits", () => {
    expect(isUKStory({ title: "Boy, 15, charged after school stabbing", uk: true })).toBe(true);
    expect(isUKStory({ title: "OECD upgrades UK growth outlook" })).toBe(true);
    expect(isUKStory({ title: "Dolphin sightings hit record levels off west coast of Scotland" })).toBe(true);
    expect(isUKStory({ title: "Britney Spears marks 45th birthday" })).toBe(false);
    expect(isUKStory({ title: "Porsche 550 J review: an £83,400 mini Spyder" })).toBe(false);
    expect(isUKStory({ title: "Ukraine talks resume in Geneva" })).toBe(false);
  });
  it("ranks a UK story above a world story covered by a few outlets", () => {
    const list = latest([
      story("world", "Al Jazeera", "Gambia votes as Barrow seeks third term", 0),
      story("world", "France 24", "Gambia votes as Barrow seeks third term in power", 0),
      story("world", "DW", "Gambia votes while Barrow seeks a third term", 0),
      { ...story("world", "Sky News", "Three migrants die in Channel crossings in two days", 6), uk: true },
    ]);
    expect(list[0].source).toBe("Sky News");
  });
  it("still leads with a huge world story", () => {
    const outlets = ["Al Jazeera", "France 24", "DW", "Euronews", "NPR", "CNBC", "Engadget", "Decrypt"];
    const list = latest([
      ...outlets.map((o) => story("world", o, "Fire at Russian nuclear weapons centre kills five", 1)),
      { ...story("world", "Sky News", "Three migrants die in Channel crossings in two days", 6), uk: true },
    ]);
    expect(list[0].title).toMatch(/nuclear/);
  });
  it("prefers a UK outlet's version when outlets are equally reliable", () => {
    const list = latest([
      story("world", "Al Jazeera", "Fire kills five at Russia's nuclear weapons research centre", 0),
      story("world", "BBC News", "Fire kills five at Russia's nuclear weapons research centre", 3),
    ]);
    expect(list.map((s) => s.source)).toEqual(["BBC News"]);
  });
  it("leaves out streaming guides", () => {
    expect(isNews("How to watch England vs Ukraine: free live streams and kick-off time")).toBe(false);
    expect(isNews("England beat Ukraine 2-0 in Wembley qualifier")).toBe(true);
  });
});

describe("matching headlines", () => {
  it("treats words outlets swap for one another as the same", () => {
    expect(sameStory(headlineWords("Bitcoin plunges to two-year low on quantum fears"), headlineWords("Bitcoin crashes to two-year low on quantum fears"))).toBe(true);
  });
  it("recognises two-word names even when one word is ordinary", () => {
    const list = latest([
      story("world", "Al Jazeera", "Commission says Manchester City officials misled inquiry into club finances", 0),
      story("markets", "City A.M.", "Al Mubarak and Soriano face bans over Manchester City alleged cheating", 1),
      story("sport", "BBC News", "Manchester City relegation likely following release of new details", 2),
      story("uk", "Sky News", "City of London police open new fraud unit", 3),
    ]);
    expect(list.filter((s) => /Manchester City/.test(s.title))).toHaveLength(1);
    expect(list.map((s) => s.source)).toContain("Sky News");
  });
  it("treats a shared name plus another shared word as the same story", () => {
    const list = latest([
      story("sport", "Sky Sports", "Max Verstappen wins thrilling season finale in Abu Dhabi", 0),
      story("sport", "BBC News", "Emotional Verstappen reveals final lap tears after promising family a win", 1),
      story("sport", "ESPN", "Tsunoda leaves Red Bull for a seat at Racing Bulls", 2),
    ]);
    expect(list.filter((s) => /Verstappen/.test(s.title))).toHaveLength(1);
    expect(list.map((s) => s.source)).toContain("ESPN");
  });
  it("never lets a reworded copy of a story on the list in later", () => {
    const list = latest([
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
