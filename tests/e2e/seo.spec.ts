import { expect, test } from "@playwright/test";

// Search engines and social sites: run once (device doesn't matter for these).
test.describe("SEO", () => {
  test.skip(({ browserName, isMobile }) => browserName !== "chromium" || isMobile, "device-independent");

  test("robots.txt allows the site and hides the studio", async ({ request }) => {
    const txt = await (await request.get("/robots.txt")).text();
    expect(txt).toMatch(/Allow: \//);
    expect(txt).toMatch(/Disallow: \/studio/);
    expect(txt).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test("sitemap lists live takes only", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/takes/instagram-wont-recommend-unlabelled-ai");
    expect(xml).not.toContain("/takes/future-take");
  });

  test("RSS feed has the latest takes", async ({ request }) => {
    const res = await request.get("/feed.xml");
    expect(res.headers()["content-type"]).toContain("application/rss+xml");
    const xml = await res.text();
    expect(xml).toContain("<title>Instagram won’t recommend unlabelled AI</title>");
    expect(xml).not.toContain("A scheduled take");
  });

  test("a take has canonical URL, article metadata and structured data", async ({ page }) => {
    await page.goto("/takes/instagram-wont-recommend-unlabelled-ai");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/takes\/instagram-wont-recommend-unlabelled-ai$/);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(ld["@type"]).toBe("OpinionNewsArticle");
    expect(ld.headline).toMatch(/Instagram/);
    expect(ld.isBasedOn).toBe("https://example.com/posted");
  });

  test("home has a title, description, RSS link and share image", async ({ page, request }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Unwired Brain/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /honest take/);
    await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute("href", /feed\.xml/);
    expect((await request.get("/opengraph-image")).headers()["content-type"]).toContain("image/png");
  });

  test("skip link jumps to the main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(page.locator("#main")).toHaveCount(1);
  });
});
