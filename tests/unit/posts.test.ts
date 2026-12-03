import { describe, expect, it } from "vitest";
import { dueShares, isLive, isScheduled } from "@/lib/posts";
import type { Post } from "@/lib/types";

const now = Date.parse("2026-12-03T18:00:00Z");
const base: Post = { id: "", storyId: "s", platform: "site", text: "", comment: "c", postedAt: "2026-12-03T10:00:00Z" };

describe("scheduling", () => {
  it("a post with no publish time is live", () => {
    expect(isLive({ ...base, id: "a" }, now)).toBe(true);
  });
  it("a future publish time hides the post", () => {
    const p = { ...base, id: "b", publishAt: "2026-12-03T19:30:00Z" };
    expect(isLive(p, now)).toBe(false);
    expect(isScheduled(p, now)).toBe(true);
  });
  it("only live, unshared posts wait under 'Ready to share on X'", () => {
    const posts: Post[] = [
      { ...base, id: "future", publishAt: "2026-12-03T19:30:00Z", xShare: { text: "x" } },
      { ...base, id: "due", publishAt: "2026-12-03T17:00:00Z", xShare: { text: "x" } },
      { ...base, id: "done", publishAt: "2026-12-03T17:00:00Z", xShare: { text: "x", done: true } },
      { ...base, id: "plain" },
    ];
    expect(dueShares(posts, now).map((p) => p.id)).toEqual(["due"]);
  });
});
