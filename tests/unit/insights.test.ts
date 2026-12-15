import { afterEach, describe, expect, it, vi } from "vitest";
import { csvCell, normQuery, summarise, toCsv, type EventRow } from "@/lib/insights";

const NOW = Date.parse("2026-12-15T12:00:00Z");

describe("Studio insights", () => {
  const rows: EventRow[] = [
    { day: "2026-12-15", kind: "click", topic: "ai", source: "BBC News", n: 3 },
    { day: "2026-12-15", kind: "view", topic: "ai", source: "BBC News", n: 10 },
    { day: "2026-12-14", kind: "click", topic: "music", source: "NME", n: 5 },
    { day: "2026-12-14", kind: "search", q: "taylor swift", n: 2 },
    { day: "2026-12-13", kind: "search", q: "taylor swift", n: 1 },
    { day: "2026-12-13", kind: "search", q: "bitcoin", n: 1 },
    { day: "2026-10-01", kind: "click", topic: "ai", source: "BBC News", n: 99 }, // older than 30 days
  ];

  it("fills every day of the period, oldest first, and leaves out older days", () => {
    const s = summarise(rows, 30, NOW);
    expect(s.daily).toHaveLength(30);
    expect(s.daily.at(-1)).toEqual({ day: "2026-12-15", reads: 3, views: 10 });
    expect(s.daily.at(-2)).toEqual({ day: "2026-12-14", reads: 5, views: 0 });
    expect(s.daily[0].day).toBe("2026-11-16");
    expect(s.totals).toEqual({ reads: 8, views: 10, searches: 4 });
  });

  it("ranks topics and outlets by opens, and searches by readers", () => {
    const s = summarise(rows, 30, NOW);
    expect(s.byTopic.map((t) => t.topic)).toEqual(["music", "ai"]);
    expect(s.byOutlet[0]).toEqual({ source: "NME", reads: 5, views: 0 });
    expect(s.searches).toEqual([{ q: "taylor swift", n: 3 }, { q: "bitcoin", n: 1 }]);
  });

  it("stores search words in one form", () => {
    expect(normQuery("  Taylor   SWIFT ")).toBe("taylor swift");
    expect(normQuery("x".repeat(100))).toHaveLength(60);
  });

  it("writes safe CSV (quotes, and no spreadsheet formulas)", () => {
    expect(csvCell('Ann "A", B')).toBe('"Ann ""A"", B"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });
});

describe("Google Analytics switch", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it("is off until a G- measurement ID is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    expect((await import("@/lib/ads")).gaEnabled()).toBe(false);
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-ABC123XYZ");
    const ads = await import("@/lib/ads");
    expect(ads.gaEnabled()).toBe(true);
    expect(ads.consentNeeded()).toBe(true);
  });
});
