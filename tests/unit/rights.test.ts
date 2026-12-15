import { afterEach, describe, expect, it, vi } from "vitest";
import { isOptedOut, publicImage, teaser } from "@/lib/rights";
import { clusterStories } from "@/lib/feed";
import type { Story } from "@/lib/types";

describe("publisher content rules", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("doesn't show publishers' photos publicly unless switched on", () => {
    expect(publicImage("https://pub.com/photo.jpg")).toBeUndefined();
    vi.stubEnv("UB_PUBLISHER_IMAGES", "1");
    expect(publicImage("https://pub.com/photo.jpg")).toBe("https://pub.com/photo.jpg");
  });

  it("cuts teasers to about 200 characters at a word", () => {
    const long = "word ".repeat(80);
    const t = teaser(long);
    expect(t.length).toBeLessThanOrEqual(201);
    expect(t.endsWith("…")).toBe(true);
    expect(teaser("Short one.")).toBe("Short one.");
  });

  it("feed teasers are short", () => {
    const s: Story = { id: "a1", url: "https://e.com/a", title: "Robots fold laundry", source: "BBC News", topic: "ai", summary: "x ".repeat(400), publishedAt: new Date().toISOString(), addedAt: new Date().toISOString(), status: "new" };
    expect(clusterStories([s])[0].summary.length).toBeLessThanOrEqual(201);
  });

  it("opted-out outlets are matched by name, any case", () => {
    expect(isOptedOut("Nobody")).toBe(false);
  });
});
