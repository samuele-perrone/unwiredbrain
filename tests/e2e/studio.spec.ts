import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll, signIn } from "./helpers";

test.describe("studio", () => {
  test("is locked behind the password", async ({ page, request }) => {
    await page.goto("/studio/posted");
    await expect(page).toHaveURL(/\/login\?next=%2Fstudio%2Fposted/);
    expect((await request.get("/api/x/connect", { maxRedirects: 0 })).status()).toBe(401);
    expect((await request.get("/api/meta/connect", { maxRedirects: 0 })).status()).toBe(401);
  });

  test("wrong password is refused", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Studio password").fill("nope");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Wrong password")).toBeVisible();
  });

  test("tonight's list fits the screen and opens a story", async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole("heading", { name: "Tonight" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Comment" }).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    // Each story once, from the most reliable free outlet: the fixture's tram strike runs on BBC News and the NYT.
    await expect(page.getByText(/Lisbon tram strike/)).toHaveCount(1);
    await expect(page.getByText("The New York Times")).toHaveCount(0);
    await expect(page.getByText(/Sample:/)).toHaveCount(11);

    await page.getByRole("link", { name: "Comment" }).first().click();
    await expect(page).toHaveURL(/\/studio\/story\/sample-.+-[a-z0-9]{4}$/);
    await expect(page.getByLabel("Your comment")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("X counter blocks a post that's too long and offers to trim", async ({ page }) => {
    await signIn(page);
    await page.getByRole("link", { name: "Comment" }).first().click();
    await page.getByLabel("Your comment").fill(`${"This sentence is long enough to matter. ".repeat(9)}`);
    await expect(page.getByText(/X allows 280/)).toBeVisible();
    await page.getByRole("button", { name: "Use the first sentences" }).click();
    await expect(page.getByText(/X allows 280/)).toHaveCount(0);
  });

  test("posted list and the share-to-accounts panel", async ({ page }) => {
    await signIn(page);
    await page.goto("/studio/posted");
    await expect(page.getByText(/Scheduled ·/)).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Share to accounts" }).first().click();
    await expect(page.getByRole("heading", { name: "Share to your accounts" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open in X" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("settings page", async ({ page }) => {
    await signIn(page);
    await page.goto("/studio/settings");
    await expect(page.getByRole("heading", { name: "Facebook & Instagram" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });
});
