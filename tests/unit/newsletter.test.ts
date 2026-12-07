import { afterEach, describe, expect, it, vi } from "vitest";
import { digest, weeklyItems } from "@/lib/newsletter";
import type { Post, Story } from "@/lib/types";

const now = Date.parse("2026-12-10T12:00:00Z");
const story: Story = { id: "s1", url: "https://bbc.co.uk/news/1", title: "Original title", source: "BBC News", topic: "uk", summary: "", publishedAt: "", addedAt: "", status: "posted" };
const post = (id: string, daysAgo: number, extra: Partial<Post> = {}): Post => ({
  id, storyId: "s1", platform: "site", slug: `take-${id}`, headline: `Headline ${id}`, comment: `Comment ${id} & more`, text: "",
  postedAt: new Date(now - daysAgo * 864e5).toISOString(), ...extra,
});

describe("weekly issue", () => {
  it("takes live website posts from the last 7 days, newest first", () => {
    const items = weeklyItems(
      [post("a", 1), post("b", 3), post("old", 8), post("x", 1, { platform: "x" }), post("later", -1), post("sched", 2, { publishAt: new Date(now + 864e5).toISOString() })],
      [story], "https://unwiredbrain.com", now,
    );
    expect(items.map((i) => i.headline)).toEqual(["Headline a", "Headline b"]);
    expect(items[0]).toMatchObject({ url: "https://unwiredbrain.com/takes/take-a", source: "BBC News", sourceUrl: "https://bbc.co.uk/news/1" });
  });
  it("builds a title, linked rich text that escapes HTML, and plain text", () => {
    const { title, html, text } = digest(weeklyItems([post("a", 1), post("b", 2)], [story], "https://unwiredbrain.com", now));
    expect(title).toBe("This week's takes: 2 stories, one honest opinion each");
    expect(html).toContain('<h3><a href="https://unwiredbrain.com/takes/take-a">Headline a</a></h3>');
    expect(html).toContain("<strong>Comment a &amp; more</strong>");
    expect(html).toContain('Source: <a href="https://bbc.co.uk/news/1">BBC News</a>');
    expect(html).toContain('<a href="https://unwiredbrain.com">unwiredbrain.com</a>');
    expect(text).toContain("Headline a\nComment a & more\nhttps://unwiredbrain.com/takes/take-a");
  });
});

describe("Substack switch", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it("stays off without a valid https address", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSTACK_URL", "unwiredbrain.substack.com");
    vi.resetModules();
    expect((await import("@/lib/newsletter")).newsletterEnabled()).toBe(false);
  });
  it("links to the subscribe page and the editor when set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSTACK_URL", "https://unwiredbrain.substack.com/");
    vi.resetModules();
    const n = await import("@/lib/newsletter");
    expect(n.newsletterEnabled()).toBe(true);
    expect(n.subscribeUrl()).toBe("https://unwiredbrain.substack.com/subscribe");
    expect(n.newIssueUrl()).toBe("https://unwiredbrain.substack.com/publish/post?type=newsletter");
  });
});
