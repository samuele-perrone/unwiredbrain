import { describe, expect, it } from "vitest";
import { X_TEXT_BUDGET, fitForX, intentUrl, trimForX, tweetIdFromUrl, xLength } from "@/lib/xlen";

describe("xLength", () => {
  it("counts every URL as 23 characters", () => {
    expect(xLength("hi https://unwiredbrain.com/takes/a-very-long-slug-that-goes-on")).toBe(3 + 23);
  });
  it("counts emoji as one character each", () => {
    expect(xLength("😂😂")).toBe(2);
  });
});

describe("tweetIdFromUrl", () => {
  it("reads x.com and twitter.com status links", () => {
    expect(tweetIdFromUrl("https://x.com/YahooFinance/status/1234567890")).toBe("1234567890");
    expect(tweetIdFromUrl("https://twitter.com/a/status/42?s=20")).toBe("42");
    expect(tweetIdFromUrl("https://example.com")).toBeUndefined();
  });
});

describe("fitting a take into X", () => {
  const long =
    "This is great news! We should have all platforms trying to use more authentic content instead of AI. The content is changing and more actions like this could potentially help real and good influencers and content creators. Good to have AI content published if needed, and hopefully people will prefer more real content.";
  it("keeps whole sentences and never rewords", () => {
    const out = fitForX(long);
    expect([...out].length).toBeLessThanOrEqual(X_TEXT_BUDGET);
    expect(long.startsWith(out)).toBe(true);
    expect(/[.!?]$/.test(out)).toBe(true);
  });
  it("leaves short text alone", () => {
    expect(fitForX("Short and sweet.")).toBe("Short and sweet.");
    expect(trimForX("Short")).toBe("Short");
  });
  it("falls back to a word cut with an ellipsis", () => {
    const one = "word ".repeat(80).trim();
    const out = trimForX(one, 50);
    expect(out.endsWith("…")).toBe(true);
    expect([...out].length).toBeLessThanOrEqual(50);
  });
  it("result plus link always fits in 280", () => {
    expect(xLength(`${fitForX(long)}\n\nhttps://unwiredbrain.com/takes/x`)).toBeLessThanOrEqual(280);
  });
});

describe("intentUrl", () => {
  it("encodes the text for X's compose screen", () => {
    expect(intentUrl("a b&c")).toBe("https://x.com/intent/post?text=a%20b%26c");
  });
});
