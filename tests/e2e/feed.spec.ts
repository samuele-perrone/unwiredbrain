import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll } from "./helpers";

// The reader-facing news feed on the home page: topics, search, likes/dislikes/stars, the first-visit swipe deck,
// the "Most read" board and Google sign-in (a test sign-in stands in for Google here).

const card = (page: Page, title: RegExp) => page.locator("main article").filter({ has: page.getByRole("heading", { name: title }) });
/** Click and wait until the server has saved it (the button updates straight away, the save follows). */
async function clickAndSave(page: Page, button: ReturnType<Page["locator"]>) {
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().startsWith(page.url().split("?")[0].replace(/\/[^/]*$/, "")));
  await button.click();
  await saved;
}
const signIn = (page: Page, name: string, next = "/") => page.goto(`/api/auth/test?name=${encodeURIComponent(name)}&next=${encodeURIComponent(next)}`);

test.describe("news feed", () => {
  test("shows news from several outlets and Sam's takes, accessible and phone-sized", async ({ page }) => {
    await page.goto("/");
    await expect(card(page, /bitcoin miners/)).toBeVisible();
    await expect(card(page, /Instagram won’t recommend/)).toContainText("Take");
    // the same story from two outlets shows once, from the outlet readable without a subscription
    await expect(page.locator("main article").filter({ hasText: "Lisbon tram strike" })).toHaveCount(1);
    await expect(card(page, /Lisbon tram strike/)).toContainText("BBC News");
    await expect(page.getByText("This should not be visible yet.")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("news opens the publisher's site in a new tab", async ({ page }) => {
    await page.goto("/");
    const link = card(page, /bitcoin miners/).getByRole("link", { name: /bitcoin miners/ });
    await expect(link).toHaveAttribute("href", "https://example.com/story-0");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });

  test("topic chips and search filter the feed", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: "Music" }).click();
    await expect(page).toHaveURL(/topic=music/);
    await expect(page.locator("main article")).toHaveCount(2);
    await expect(page.locator("main article").first()).toContainText("Music");

    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search the news" }).fill("octopus");
    await page.getByRole("searchbox", { name: "Search the news" }).press("Enter");
    await expect(page).toHaveURL(/q=octopus/);
    await expect(page.getByRole("status").filter({ hasText: "1 story for “octopus”" })).toBeVisible();
    await expect(page.locator("main article")).toHaveCount(1);
    await page.goto("/?q=zzzz");
    await expect(page.getByText("No stories match “zzzz”")).toBeVisible();
    await expectAccessible(page);
  });

  test("first visit: swipe deck with like / not for me buttons, then the feed", async ({ page }) => {
    await page.goto("/");
    const deck = page.getByRole("region", { name: "New here? Swipe to tune your feed" });
    await expect(deck).toBeVisible();
    await expect(deck.getByText("1 of")).toBeVisible();
    await deck.getByRole("button", { name: /^Like:/ }).click();
    await expect(deck.getByText("2 of")).toBeVisible();
    await deck.getByRole("button", { name: /^Not for me:/ }).click();
    await expect(deck.getByText("3 of")).toBeVisible();
    await deck.press("ArrowRight");
    await expect(deck.getByText("4 of")).toBeVisible();
    await expectAccessible(page);
    await deck.getByRole("button", { name: "Skip" }).click();
    await expect(deck).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("region", { name: /Swipe to tune/ })).toHaveCount(0);
  });

  test("the top card can be dragged off like a real card", async ({ page, isMobile }) => {
    test.skip(isMobile, "mouse drag (touch swipes use the same pointer events)");
    await page.goto("/");
    const deck = page.getByRole("region", { name: /Swipe to tune/ });
    const top = deck.locator("[aria-hidden='false']").first();
    const box = (await top.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + 80, { steps: 5 });
    await page.mouse.move(box.x + box.width / 2 + 220, box.y + 90, { steps: 5 });
    await page.mouse.up();
    await expect(deck.getByText("2 of")).toBeVisible();
  });

  test("like, star and dislike; stars are kept on the Starred page", async ({ page }) => {
    await page.goto("/?tab=latest");
    const octopus = card(page, /octopus/);
    const like = octopus.getByRole("button", { name: /^Like( \d+)?$/ });
    await clickAndSave(page, like);
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(like).toHaveAccessibleName(/^Like \d+$/); // shows the like count
    await clickAndSave(page, octopus.getByRole("button", { name: "Star" }));
    await expect(octopus.getByRole("button", { name: "Starred" })).toHaveAttribute("aria-pressed", "true");

    const tram = card(page, /Lisbon tram/);
    await clickAndSave(page, tram.getByRole("button", { name: /Dislike/ }));
    await expect(page.getByText(/Hidden: .*Lisbon tram/)).toBeVisible();
    await expect(card(page, /Lisbon tram/)).toHaveCount(0);

    await page.reload(); // saved for this device
    await expect(card(page, /octopus/).getByRole("button", { name: "Starred" })).toBeVisible();
    await expect(card(page, /Lisbon tram/)).toHaveCount(0); // disliked stories leave the feed

    await page.goto("/starred");
    await expect(page.getByRole("heading", { name: "Starred", level: 1 })).toBeVisible();
    await expect(card(page, /octopus/)).toBeVisible();
    await expectAccessible(page);
    await clickAndSave(page, card(page, /octopus/).getByRole("button", { name: "Starred" }));
    await page.reload();
    await expect(page.getByText("Nothing starred yet.")).toBeVisible();
  });

  test("For you puts stories related to a starred one first", async ({ page }) => {
    await page.goto("/?tab=latest");
    await clickAndSave(page, card(page, /bitcoin miners/).getByRole("button", { name: "Star" }));
    await expect(card(page, /bitcoin miners/).getByRole("button", { name: "Starred" })).toBeVisible();
    await page.goto("/");
    await page.getByRole("region", { name: /Swipe to tune/ }).getByRole("button", { name: "Skip" }).click().catch(() => {});
    const first = page.locator("main article").first();
    await expect(first).toContainText(/bitcoin|stablecoin/i);
  });

  test("Most read board counts article opens", async ({ page, request }) => {
    expect((await request.post("/api/events", { data: { id: "st10-fixture", kind: "click" } })).status()).toBe(204);
    expect((await request.post("/api/events", { data: { id: "bad id!", kind: "click" } })).status()).toBe(400);
    expect((await request.post("/api/events", { data: { id: "st10-fixture", kind: "like" } })).status()).toBe(400);
    await page.goto("/");
    const board = page.getByRole("region", { name: /Most read|Most talked about/ }).filter({ visible: true }).first();
    await expect(board).toBeVisible();
    await expect(board.getByRole("link").first()).toContainText("octopus");
  });

  test("sign in, pick topics, keep likes made before signing in, delete the account", async ({ page }, info) => {
    await page.goto("/?tab=latest");
    await clickAndSave(page, card(page, /jazz label/).getByRole("button", { name: "Star" }));
    await expect(card(page, /jazz label/).getByRole("button", { name: "Starred" })).toBeVisible();

    const name = `Reader ${info.project.name} ${info.repeatEachIndex}-${info.retry}`;
    await signIn(page, name, "/account");
    await expect(page.getByRole("heading", { name: "Your account", exact: true })).toBeVisible();
    await expect(page.getByText(name)).toBeVisible();
    await expectAccessible(page);

    const topics = page.getByRole("group", { name: "Topics in your feed" });
    for (const t of ["UK", "Politics", "World", "Business & markets", "AI & tech", "Apps & devices", "Science & environment", "Health", "Sport", "Film & TV"])
      await topics.getByLabel(t, { exact: true }).uncheck();
    await page.getByRole("button", { name: "Save topics" }).click();
    await expect(page.getByText("Your topics are saved.")).toBeVisible();
    await expect(page.locator("main article").first()).toContainText("Music");
    await expect(page.locator("main article").filter({ hasText: "bitcoin" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: "Politics" })).toHaveCount(0);
    // search still looks through everything
    await page.goto("/?q=bitcoin");
    await expect(page.locator("main article")).toHaveCount(1);

    await page.goto("/starred"); // the star from before signing in moved to the account
    await expect(card(page, /jazz label/)).toBeVisible();

    await page.goto("/account");
    await page.getByLabel("Type “delete” to confirm").fill("delete");
    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page.getByText("Your account and everything in it were deleted.")).toBeVisible();
    await page.goto("/starred");
    await expect(page.getByText("Nothing starred yet.")).toBeVisible();
  });

  test("Google sign-in stays off until it's configured; test sign-in only goes to this site", async ({ request }) => {
    expect((await request.get("/api/auth/google", { maxRedirects: 0 })).status()).toBe(503);
    const res = await request.get("/api/auth/test?next=//evil.com", { maxRedirects: 0 });
    expect(res.headers()["location"]).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
  });
});
