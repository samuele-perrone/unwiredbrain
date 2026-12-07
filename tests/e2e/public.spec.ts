import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll } from "./helpers";

test.describe("public website", () => {
  test("home page lists live takes and fits the screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Instagram won’t recommend/ }).first()).toBeVisible();
    await expect(page.getByText("This should not be visible yet.")).toHaveCount(0); // scheduled post hidden
    await expect(page.getByRole("link", { name: "Unwired Brain on X" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Unwired Brain on Facebook" })).toHaveAttribute("href", "https://www.facebook.com/unwiredbrain.profile");
    await expect(page.getByRole("button", { name: /Share/ }).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("a take has a readable address, the comment and a share menu", async ({ page, isMobile }) => {
    await page.goto("/takes/instagram-wont-recommend-unlabelled-ai");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Instagram won’t recommend/);
    await expect(page.getByText("This is great news!")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    if (!isMobile) {
      await page.getByRole("button", { name: /^Share/ }).first().click();
      await expect(page.getByRole("menuitem", { name: "X" })).toHaveAttribute("href", /x\.com\/intent\/post/);
      await expect(page.getByRole("menuitem", { name: "Facebook" })).toHaveAttribute("href", /facebook\.com\/sharer/);
    }
  });

  test("old /p/<id> links redirect to the readable address", async ({ page }) => {
    await page.goto("/p/p1-fixture");
    await expect(page).toHaveURL(/\/takes\/instagram-wont-recommend-unlabelled-ai$/);
  });

  test("scheduled and unknown takes aren't public", async ({ page }) => {
    await page.goto("/takes/future-take");
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  });

  test("privacy policy is accessible", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("theme switch cycles system → light → dark", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /Theme:/ });
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectAccessible(page); // dark theme contrast too
  });

  test("share card and ads.txt respond", async ({ request }) => {
    expect((await request.get("/api/card/p1-fixture")).headers()["content-type"]).toContain("image/png");
    expect((await request.get("/api/card/p1-fixture?type=jpg")).headers()["content-type"]).toContain("image/jpeg");
    expect((await request.get("/ads.txt")).status()).toBe(404); // dormant until AdSense is set up
  });

  test("header shows the brain logo and brand files are served", async ({ page, request }) => {
    await page.goto("/");
    const mark = page.locator("header svg[viewBox='24 12 268 268']").first();
    await expect(mark).toBeVisible();
    const box = await mark.boundingBox();
    expect(box && Math.abs(box.width - box.height)).toBeLessThan(1);
    for (const path of ["/icon.svg", "/brand/unwired-brain-avatar-black.png", "/brand/unwired-brain-mark-black.svg"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
    }
  });

  test("newsletter signup on the home page, every take and the footer", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("region", { name: "Get my takes by email" });
    await expect(box).toBeVisible();
    await expect(box.getByRole("link", { name: "Subscribe on Substack ↗" })).toHaveAttribute("href", "https://unwiredbrain-e2e.substack.com/subscribe");
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Newsletter ↗" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    const take = await page.locator('main a[href^="/takes/"]').first().getAttribute("href");
    await page.goto(take!);
    await expect(page.getByRole("region", { name: "Get my takes by email" })).toBeVisible();
    await expectAccessible(page);
  });
});
