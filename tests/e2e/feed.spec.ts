import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll, signIn as studioSignIn } from "./helpers";

// The reader-facing news feed on the home page: topics, search, likes/dislikes/stars,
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

  test("safe to monetise: no publisher photos, short teasers, a For publishers page", async ({ page, request }) => {
    await page.goto("/?tab=latest");
    await expect(page.locator("main article").first()).toBeVisible();
    // no publisher photos: our topic artwork, or a credited free stock photo
    await expect(page.locator("main article img:not([src^='/brand/'])")).toHaveCount(0);
    await expect(card(page, /bitcoin miners/).locator("svg[viewBox='0 0 320 180']")).toBeVisible();
    const withPhoto = card(page, /telescope spots water/);
    await expect(withPhoto.locator("img")).toHaveAttribute("src", "/brand/unwired-brain-avatar-black.png");
    await expect(withPhoto.getByRole("link", { name: "Test Photographer, CC BY 2.0" })).toHaveAttribute("href", "https://www.flickr.com/photos/test/1");
    // two stories share this logo: only the first on the page shows it, credited
    const withLogo = page.locator("main article").filter({ hasText: "Logo:" });
    await expect(withLogo).toHaveCount(1);
    await expect(withLogo.getByRole("link", { name: /Brand Office, Public domain, via Wikimedia Commons/ })).toBeVisible();
    // the same picture never shows twice on a page: the later card gets the artwork
    await expect(page.locator("main article img[src='/brand/unwired-brain-mark-black.png']")).toHaveCount(1);
    const shareCard = await request.get("/api/card/p1-fixture");
    expect(shareCard.status()).toBe(200);
    await page.getByRole("contentinfo").getByRole("link", { name: "For publishers" }).click();
    await expect(page.getByRole("heading", { name: "For publishers", level: 1 })).toBeVisible();
    await expect(page.getByText(/never copy or republish/)).toBeVisible();
    await expect(page).toHaveTitle(/For publishers/);
    await expectAccessible(page);
  });

  test("SEO: topic pages are indexable with their own title; search results are not", async ({ page, request }) => {
    await page.goto("/topics/ai");
    await expect(page).toHaveTitle(/AI & tech news/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/topics\/ai$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /latest ai & tech news from .+/i);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/AI & tech news/);
    await expectAccessible(page);
    await page.goto("/?q=bitcoin");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await page.goto("/?topic=music");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/topics\/music$/);
    expect((await request.get("/topics/nope")).status()).toBe(404);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/topics/music");
  });

  test("news opens the publisher's site in a new tab", async ({ page }) => {
    await page.goto("/");
    const link = card(page, /bitcoin miners/).getByRole("link", { name: /bitcoin miners/ });
    await expect(link).toHaveAttribute("href", "https://example.com/story-0");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });

  test("a card's share menu opens fully, on top of the cards below", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones use the system share sheet");
    await page.goto("/?tab=latest");
    const c = card(page, /bitcoin miners/);
    await c.getByRole("button", { name: /^Share/ }).click();
    for (const name of ["X", "Email", "Copy link"]) {
      const item = page.getByRole("menuitem", { name });
      await item.scrollIntoViewIfNeeded();
      const box = (await item.boundingBox())!;
      // the item itself is what's under the pointer at its centre (not clipped or covered)
      const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role=menuitem]")?.textContent ?? "", [box.x + box.width / 2, box.y + box.height / 2]);
      expect(onTop, name).toContain(name);
    }
  });

  test("topic chips and search filter the feed", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: "Music" }).click();
    await expect(page).toHaveURL(/\/topics\/music$/);
    await expect(page).toHaveTitle(/Music news/);
    // (Next keeps the previous page hidden for back/forward, so count only what's on screen)
    const shown = page.locator("main article").filter({ visible: true });
    await expect(shown).toHaveCount(2);
    await expect(shown.first()).toContainText("Music");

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

  test("no swipe banner on the web (kept for a future phone app)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: /Swipe/ })).toHaveCount(0);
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

    // a dislike is just a reaction: the story stays put
    const tram = card(page, /Lisbon tram/);
    const dislike = tram.getByRole("button", { name: "Dislike" });
    await clickAndSave(page, dislike);
    await expect(dislike).toHaveAttribute("aria-pressed", "true");
    await expect(card(page, /Lisbon tram/)).toBeVisible();

    await page.reload(); // saved for this device
    await expect(card(page, /octopus/).getByRole("button", { name: "Starred" })).toBeVisible();
    await expect(card(page, /octopus/).getByRole("button", { name: /^Like/ })).toHaveAttribute("aria-pressed", "true");
    await expect(card(page, /Lisbon tram/).getByRole("button", { name: "Dislike" })).toHaveAttribute("aria-pressed", "true");

    await page.goto("/starred");
    await expect(page.getByRole("heading", { name: "Starred", level: 1 })).toBeVisible();
    await expect(card(page, /octopus/)).toBeVisible();
    await expectAccessible(page);
    await clickAndSave(page, card(page, /octopus/).getByRole("button", { name: "Starred" }));
    await page.reload();
    await expect(page.getByText("Nothing starred yet.")).toBeVisible();
  });

  test("starring, liking and disliking don't reorder For you until the next news fetch", async ({ page }) => {
    await page.goto("/");
    const order = () => page.locator("main article").evaluateAll((els) => els.map((e) => e.getAttribute("data-item")));
    const before = await order();
    const stablecoin = card(page, /stablecoin/);
    await clickAndSave(page, stablecoin.getByRole("button", { name: "Star" }));
    await clickAndSave(page, card(page, /octopus/).getByRole("button", { name: "Dislike" }));
    await clickAndSave(page, card(page, /jazz label/).getByRole("button", { name: /^Like/ }));
    expect(await order()).toEqual(before);
    await page.reload();
    expect(await order()).toEqual(before); // the fixture's last fetch was before these stars
    await expect(page.getByText("Related to a story you starred")).toHaveCount(0);
  });

  test("moving between pages keeps your taps (pages are kept in the browser for a minute)", async ({ page }) => {
    await page.goto("/topics/science");
    const shown = () => page.locator("main article").filter({ visible: true });
    await expect(shown().first()).toBeVisible();
    // visit Music, come back to Science through the links (client navigation, the kept copy of the page)
    const chips = page.getByRole("navigation", { name: "Topics" });
    await chips.getByRole("link", { name: "Music" }).click();
    await expect(page).toHaveURL(/\/topics\/music$/);
    await chips.filter({ visible: true }).getByRole("link", { name: "Science & environment" }).click();
    await expect(page).toHaveURL(/\/topics\/science$/);
    const octopus = shown().filter({ has: page.getByRole("heading", { name: /octopus/ }) });
    await clickAndSave(page, octopus.getByRole("button", { name: "Star" }));
    await chips.filter({ visible: true }).getByRole("link", { name: "Music" }).click();
    await expect(page).toHaveURL(/\/topics\/music$/);
    await chips.filter({ visible: true }).getByRole("link", { name: "Science & environment" }).click();
    await expect(shown().filter({ has: page.getByRole("heading", { name: /octopus/ }) }).getByRole("button", { name: "Starred" })).toHaveAttribute("aria-pressed", "true");
  });

  test("Most read board counts article opens", async ({ page, request }) => {
    expect((await request.post("/api/events", { data: { id: "st10-fixture", kind: "click" } })).status()).toBe(204);
    expect((await request.post("/api/events", { data: { id: "bad id!", kind: "click" } })).status()).toBe(400);
    expect((await request.post("/api/events", { data: { id: "st10-fixture", kind: "like" } })).status()).toBe(400);
    await page.goto("/");
    const board = page.getByRole("region", { name: /Most read|Most talked about/ }).filter({ visible: true }).first();
    await expect(board).toBeVisible();
    await expect(board.getByRole("link").filter({ hasText: "octopus" })).toContainText(/\d+ reads?/);
    await expect(board).not.toContainText(/\d+ views?/); // view counts aren't shown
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

  test("the avatar menu has Your account, Starred and Sign out", async ({ page }, info) => {
    const name = `Menu ${info.project.name} ${info.repeatEachIndex}-${info.retry}`;
    await signIn(page, name, "/");
    const avatar = page.getByRole("button", { name: `Account menu: ${name}` });
    await avatar.click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Your account" })).toHaveAttribute("href", "/account");
    await expect(menu.getByRole("menuitem", { name: "Starred" })).toBeVisible();
    await expectAccessible(page);
    await menu.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Account menu/ })).toHaveCount(0);
  });

  test("Google sign-in stays off until it's configured; test sign-in only goes to this site", async ({ request }) => {
    expect((await request.get("/api/auth/google", { maxRedirects: 0 })).status()).toBe(503);
    const res = await request.get("/api/auth/test?next=//evil.com", { maxRedirects: 0 });
    expect(res.headers()["location"]).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
  });
});

test.describe("leads and insights", () => {
  test("signed-in readers opt in to emails; the studio sees them in Insights and the leads CSV", async ({ page }, info) => {
    const name = `Lead ${info.project.name} ${info.repeatEachIndex}-${info.retry}`;
    const email = `${`g:test-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.slice(2)}@example.com`;
    await signIn(page, name, "/?q=Octopus");
    // the one-time roundup card in the feed (under the feed on phones)
    const prompt = page.getByRole("region", { name: "The weekly roundup" });
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: "Yes, send it" }).click();
    await expect(page.getByRole("region", { name: "The weekly roundup" })).toHaveCount(0);

    await page.goto("/account#emails");
    const emails = page.getByRole("region", { name: "Emails" });
    await expect(emails.getByLabel(/The weekly roundup/)).toBeChecked();
    await emails.getByLabel(/Offers from our partners/).check();
    await emails.getByRole("button", { name: "Save email choices" }).click();
    await expect(page.getByText("Your email choices are saved.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Emails" }).getByLabel(/Offers from our partners/)).toBeChecked();
    await expectAccessible(page);

    await studioSignIn(page);
    await page.goto("/studio/insights");
    await expect(page.getByRole("heading", { name: "Insights", level: 1 })).toBeVisible();
    await expect(page.getByText("Weekly roundup opt-ins")).toBeVisible();
    await expect(page.getByRole("region", { name: "Top searches" })).toContainText("octopus");
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);

    const csv = await (await page.request.get("/studio/insights/leads.csv")).text();
    expect(csv.split("\r\n")[0]).toBe("email,name,signed_up,roundup_opt_in,partner_offers_opt_in,top_topics");
    expect(csv).toContain(email);
  });

  test("the leads export needs the studio password", async ({ request }) => {
    const res = await request.get("/studio/insights/leads.csv", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(res.status());
  });

  test("Google Analytics stays off until it's set up", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("script#ga4")).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Cookie choices" })).toHaveCount(0);
  });
});
