import { describe, expect, it } from "vitest";
import { artVariant, hash, isSensitive, photoQuery, pickIndex } from "@/lib/pictures";
import { clusterStories } from "@/lib/feed";
import type { Story } from "@/lib/types";

describe("card pictures", () => {
  it("searches photos by the headline's ordinary words, not names or filler", () => {
    expect(photoQuery("Bitcoin miners move rigs to Iceland geothermal plants")).toBe("geothermal bitcoin miners");
    expect(photoQuery("Taylor Swift announces stadium tour")).toBe("announces stadium tour");
    expect(photoQuery("NHS waiting lists fall")).toBe("waiting lists fall");
    expect(photoQuery("Why it’s not over")).toBe("");
  });

  it("never uses a stock photo for deaths, crimes, wars or disasters", () => {
    expect(isSensitive("Man found guilty of murdering friend")).toBe(true);
    expect(isSensitive("Missile attack hits port")).toBe(true);
    expect(isSensitive("Children's charity appeal")).toBe(true);
    expect(isSensitive("Apple unveils new MacBook")).toBe(false);
  });

  it("gives each story a stable artwork design and photo choice", () => {
    expect(hash("abc")).toBe(hash("abc"));
    expect(artVariant("story-1")).toBe(artVariant("story-1"));
    expect(new Set(Array.from({ length: 60 }, (_, i) => artVariant(`s${i}`))).size).toBe(6);
    expect(pickIndex("x", 0)).toBe(-1);
    expect(pickIndex("x", 8)).toBeLessThan(5);
  });

  it("feed items carry the story's stock photo", () => {
    const s: Story = {
      id: "p1", url: "https://e.com/p", title: "Telescope spots water", source: "BBC News", topic: "science", summary: "",
      publishedAt: new Date().toISOString(), addedAt: new Date().toISOString(), status: "new",
      photo: { src: "https://images.pexels.com/1.jpg", by: "Ann", byUrl: "https://pexels.com/@ann", page: "https://pexels.com/photo/1" },
    };
    expect(clusterStories([s])[0].photo?.by).toBe("Ann");
    expect(clusterStories([{ ...s, photo: null }])[0].photo).toBeUndefined();
  });
});
