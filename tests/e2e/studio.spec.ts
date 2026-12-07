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

  test("news list fits the screen, filters by category and opens a story", async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole("heading", { name: "Latest news" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Write", exact: true }).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    // Each story once, from the most reliable free outlet: the fixture's tram strike runs on BBC News and the NYT.
    await expect(page.getByText(/Lisbon tram strike/)).toHaveCount(1);
    await expect(page.getByText("The New York Times")).toHaveCount(0);
    await expect(page.getByText(/Sample:/)).toHaveCount(11);

    // Categories beyond Sam's favourites, as filter chips.
    const cats = page.getByRole("navigation", { name: "Categories" });
    for (const name of ["UK", "Politics", "Sport", "Film & TV", "Health"]) await expect(cats.getByRole("link", { name })).toBeVisible();
    await cats.getByRole("link", { name: "Music" }).click();
    await expect(page).toHaveURL(/\/studio\?topic=music$/);
    await expect(cats.getByRole("link", { name: "Music" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText(/Sample:/)).toHaveCount(2);
    await cats.getByRole("link", { name: "Sport" }).click();
    await expect(page.getByText("Nothing waiting.")).toBeVisible();

    await cats.getByRole("link", { name: "All" }).click();
    await page.getByRole("link", { name: "Write", exact: true }).first().click();
    await expect(page).toHaveURL(/\/studio\/story\/sample-.+-[a-z0-9]{4}$/);
    await expect(page.getByLabel("Your opinion")).toBeVisible();
    await expect(page.getByRole("button", { name: "Post to unwiredbrain.com" })).toBeVisible();
    await expect(page.getByLabel("X post")).toHaveCount(0); // sharing happens after posting, not here
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("select several stories and write them one after another", async ({ page }) => {
    await signIn(page);
    const cards = page.getByRole("listitem").filter({ has: page.getByRole("checkbox", { name: /^Select:/ }) });
    for (const i of [0, 1, 2]) await cards.nth(i).getByText("Select", { exact: true }).click();
    await expect(page.getByRole("checkbox", { name: /^Select:/, checked: true })).toHaveCount(3);
    const bar = page.getByRole("region", { name: "Selected stories" });
    await expect(bar.getByText("3 selected")).toBeVisible();
    await expectAccessible(page);
    await bar.getByRole("link", { name: "Write all 3 →" }).click();
    await expect(page).toHaveURL(/\/studio\/story\/sample-[^?]+\?queue=sample-[^,]+,sample-.+$/);
    // Next keeps recently visited pages mounted but hidden, so only count what's on screen.
    const left = page.getByText(/more selected after this/).filter({ visible: true });
    const skip = page.getByRole("link", { name: "Skip to next →" }).filter({ visible: true });
    await expect(left).toHaveText("2 more selected after this");
    await skip.click();
    await expect(left).toHaveText("1 more selected after this");
    await skip.click();
    await expect(left).toHaveCount(0);
    await expect(page.getByLabel("Your opinion").filter({ visible: true })).toBeVisible();
  });

  test("posted list and the manual share panel", async ({ page }) => {
    await signIn(page);
    await page.goto("/studio/posted");
    await expect(page.getByText(/Scheduled ·/)).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Share to accounts" }).first().click();
    await expect(page.getByRole("heading", { name: "Share it on your accounts" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Post on X" })).toHaveAttribute("href", /^https:\/\/x\.com\/intent\/post\?text=.+unwiredbrain|^https:\/\/x\.com\/intent\/post\?text=.+takes/);
    await expect(page.getByRole("link", { name: "Share on Facebook" })).toHaveAttribute("href", /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=.+takes/);
    await expect(page.getByRole("button", { name: "Copy caption" })).toBeVisible();
    await expect(page.getByText(/Save card|Share card to Instagram/)).toBeVisible();
    for (const handle of ["@UnwiredBrain ↗", "Unwired Brain ↗", "@unwiredbrain ↗"]) await expect(page.getByRole("link", { name: handle, exact: true })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("newsletter page builds this week's issue", async ({ page }) => {
    await signIn(page);
    await page.getByRole("link", { name: "Newsletter" }).filter({ visible: true }).first().click();
    await expect(page.getByRole("heading", { name: "Newsletter" })).toBeVisible();
    await expect(page.getByText("unwiredbrain-e2e.substack.com")).toBeVisible();
    // The fixture's posts age out of the 7-day window, so accept either the issue or the empty state.
    await expect(page.getByRole("button", { name: "Copy issue" }).or(page.getByText("No takes in the last 7 days yet."))).toBeVisible();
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
