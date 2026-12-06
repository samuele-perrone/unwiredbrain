import { describe, expect, it } from "vitest";
import { ACCOUNTS, facebookShareUrl, instagramCaption, xShareUrl } from "@/lib/share";
import { nextHref, withQueue } from "@/lib/queue";
import { xLength } from "@/lib/xlen";

const take = "https://unwiredbrain.com/takes/bitcoin-is-safe";

describe("manual sharing", () => {
  it("links each platform to the Unwired Brain account", () => {
    expect(ACCOUNTS.x.profile).toBe("https://x.com/UnwiredBrain");
    expect(ACCOUNTS.instagram.profile).toBe("https://www.instagram.com/unwiredbrain");
    expect(ACCOUNTS.facebook.profile).toMatch(/^https:\/\/www\.facebook\.com\/unwiredbrain/);
  });
  it("opens X with the comment and the take's link, within 280", () => {
    const url = new URL(xShareUrl("Long comment. ".repeat(40), take));
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    const text = url.searchParams.get("text")!;
    expect(text.endsWith(`\n\n${take}`)).toBe(true);
    expect(xLength(text)).toBeLessThanOrEqual(280);
  });
  it("opens Facebook's share dialog for the take", () => {
    expect(facebookShareUrl(take)).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(take)}`);
  });
  it("writes an Instagram caption with credit and no dead link", () => {
    const c = instagramCaption(" Safe for now. ", "Bitcoin is safe", "CoinDesk");
    expect(c).toBe("Safe for now.\n\nBitcoin is safe (via CoinDesk)\nFull story and source: link in bio.");
    expect(c).not.toMatch(/https?:/);
  });
});

describe("writing several picked stories in a row", () => {
  it("opens the next story with the rest of the queue", () => {
    expect(nextHref(["b", "c", "d"])).toBe("/studio/story/b?queue=c,d");
    expect(nextHref(["d"])).toBe("/studio/story/d");
  });
  it("keeps the queue on links, before the #hash", () => {
    expect(withQueue("/studio/posted/x#share", ["b", "c"])).toBe("/studio/posted/x?queue=b,c#share");
    expect(withQueue("/studio/posted/x#share", [])).toBe("/studio/posted/x#share");
  });
});
