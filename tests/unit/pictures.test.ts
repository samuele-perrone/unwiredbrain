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
      photo: { from: "openverse", src: "https://live.staticflickr.com/1.jpg", by: "Ann", byUrl: "https://flickr.com/p/1", page: "https://flickr.com/p/1", license: "CC BY 2.0" },
    };
    expect(clusterStories([s])[0].photo?.by).toBe("Ann");
    expect(clusterStories([{ ...s, photo: null }])[0].photo).toBeUndefined();
  });
});

describe("real pictures of the story's subject", () => {
  it("finds named subjects, longest first, skipping sentence-case first words", async () => {
    const { entityCandidates } = await import("@/lib/pictures");
    expect(entityCandidates("McLaren reveal Lambiase start date as Red Bull confirm new racing structure")).toEqual(["Red Bull", "Lambiase"]);
    expect(entityCandidates("McLaren reveal Lambiase start date", "Earlier today McLaren confirmed it.")).toEqual(["McLaren", "Lambiase"]);
    expect(entityCandidates("Trump to host day two of G20 after summit")).toEqual(["G20"]);
    expect(entityCandidates("Donald Trump hosts G20")).toEqual(["Donald Trump", "G20"]);
    expect(entityCandidates("Apple delays Watch features")).toEqual(["Apple Inc."]); // known brand names go to the company's article
    expect(entityCandidates("Ending e-bike chaos is a win for Londoners")).toEqual(["Londoners"]);
    expect(entityCandidates("Labour and Reform clash over Bank of England")).toEqual(["Bank of England", "Labour Party (UK)", "Reform UK"]);
  });

  it("only accepts licences anyone may reuse with credit", async () => {
    const { freeLicense, cleanArtist } = await import("@/lib/pictures");
    for (const ok of ["Public domain", "PD", "CC0", "CC BY 4.0", "CC BY-SA 3.0", "CC-BY-SA-2.0"]) expect(freeLicense(ok), ok).toBe(true);
    for (const no of ["Fair use", "CC BY-NC 2.0", "CC BY-ND 4.0", "GFDL", undefined]) expect(freeLicense(no), String(no)).toBe(false);
    expect(cleanArtist('<bdi><a href="x">Daniel Torok</a></bdi>')).toBe("Daniel Torok");
    expect(cleanArtist("<b>Original: </b> Apple Inc.")).toBe("Apple Inc.");
  });
});

describe("picture relevance checks", () => {
  it("rejects the wrong sense of a word", async () => {
    const { plausibleSubject } = await import("@/lib/pictures");
    expect(plausibleSubject("Bird of prey", "sport", false)).toBe(false);
    expect(plausibleSubject("Part of a plant", "sport", false)).toBe(false);
    expect(plausibleSubject("English cricketer (born 1990)", "sport", false)).toBe(true);
    expect(plausibleSubject("American electronic music duo", "music", false)).toBe(true);
    expect(plausibleSubject("Genus of plants", "science", false)).toBe(false);
    expect(plausibleSubject("Argentine footballer (born 1987)", "sport", false)).toBe(true);
  });
  it("keyword photos must mention every search word", async () => {
    const { titleMatches } = await import("@/lib/pictures");
    expect(titleMatches("Hverir Geothermal Area, Iceland", "geothermal")).toBe(true);
    expect(titleMatches("Neelides sp. as imagined by H. R. Giger", "forests tomorrow")).toBe(false);
    expect(titleMatches("Smartphone apps on a table", "smartphone apps")).toBe(true);
  });
});
