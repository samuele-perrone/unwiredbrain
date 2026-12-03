import { describe, expect, it } from "vitest";
import { findPost, findStory, postHref, slugify, storySlug, uniquePostSlug } from "@/lib/slug";

describe("slugify", () => {
  it("makes readable, lowercase, hyphenated slugs", () => {
    expect(slugify("Bitcoin is safe “for now”. Comforting.")).toBe("bitcoin-is-safe-for-now-comforting");
  });
  it("drops apostrophes instead of splitting words", () => {
    expect(slugify("Instagram won’t recommend ‘unlabelled’ AI")).toBe("instagram-wont-recommend-unlabelled-ai");
  });
  it("strips accents and turns & into and", () => {
    expect(slugify("Café & Crème")).toBe("cafe-and-creme");
  });
  it("caps length at a word boundary", () => {
    const s = slugify("one two three four five six seven eight nine ten eleven twelve thirteen", 30);
    expect(s.length).toBeLessThanOrEqual(30);
    expect(s.endsWith("-")).toBe(false);
  });
});

describe("post and story addresses", () => {
  const posts = [
    { id: "a1", slug: "hello-world", headline: "Hello world", platform: "site" as const },
    { id: "b2", headline: "No slug yet", platform: "site" as const },
    { id: "x9", headline: "X record", platform: "x" as const },
  ];
  it("uses the stored slug, falling back to the headline", () => {
    expect(postHref(posts[0])).toBe("/takes/hello-world");
    expect(postHref(posts[1])).toBe("/takes/no-slug-yet");
  });
  it("finds posts by slug or id", () => {
    expect(findPost(posts, "hello-world")?.id).toBe("a1");
    expect(findPost(posts, "b2")?.id).toBe("b2");
    expect(findPost(posts, "x9")?.id).toBe("x9");
  });
  it("never reuses a slug", () => {
    expect(uniquePostSlug("Hello world", posts, "z")).toBe("hello-world-2");
    expect(uniquePostSlug("Brand new", posts, "z")).toBe("brand-new");
  });
  it("story slugs keep 4 id characters to stay unique", () => {
    const story = { id: "4d03654c-62b", title: "Instagram bans unlabeled AI content" };
    expect(storySlug(story)).toBe("instagram-bans-unlabeled-ai-content-4d03");
    expect(findStory([story], "instagram-bans-unlabeled-ai-content-4d03")?.id).toBe(story.id);
  });
});
