import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll, signIn } from "./helpers";

// The YouTube download tool. UB_YTDLP_FAKE=1 (playwright.config.ts) answers with a canned video, so YouTube is never called.
test.describe("youtube download", () => {
  test("is hidden behind the studio login and not in the menu", async ({ page, request }) => {
    await page.goto("/studio/download");
    await expect(page).toHaveURL(/\/login\?next=%2Fstudio%2Fdownload/);
    const r = await request.get("/studio/download/file?v=jNQXAC9IVRw&f=mp3", { maxRedirects: 0 });
    expect([307, 401]).toContain(r.status());
    await signIn(page);
    await expect(page.locator('a[href="/studio/download"]')).toHaveCount(0);
  });

  test("takes a link and offers video and audio downloads", async ({ page }) => {
    await signIn(page);
    await page.goto("/studio/download");
    await expect(page.getByRole("heading", { name: "YouTube download" })).toBeVisible();
    const input = page.getByLabel("YouTube link");

    await input.fill("https://vimeo.com/12345");
    await page.getByRole("button", { name: "Get formats" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText(/doesn't look like a YouTube video link/);

    await input.fill("https://youtu.be/jNQXAC9IVRw?si=share");
    await page.getByRole("button", { name: "Get formats" }).click();
    const formats = page.getByRole("region", { name: "Download formats" });
    await expect(formats.getByRole("heading", { name: "Sample video for tests" })).toBeVisible();
    await expect(formats.getByText("Unwired Brain · 3:32")).toBeVisible();
    // Only the sizes the video has (fake: up to 1080p), plus best and WebM.
    for (const name of ["MP4 · Best", "MP4 · 1080p", "MP4 · 720p", "MP4 · 360p", "WebM · Best", "MP3", "M4A", "Opus", "WAV"])
      await expect(formats.getByRole("link", { name: new RegExp(`^${name.replace(/[.·]/g, "\\$&")}`) })).toBeVisible();
    await expect(formats.getByRole("link", { name: /4K/ })).toHaveCount(0);
    await expect(formats.getByRole("link", { name: /^MP3/ })).toHaveAttribute("href", "/studio/download/file?v=jNQXAC9IVRw&f=mp3");
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("sends the file as a download and explains bad requests", async ({ page }) => {
    await signIn(page);
    const ok = await page.request.get("/studio/download/file?v=jNQXAC9IVRw&f=mp3");
    expect(ok.status()).toBe(200);
    expect(ok.headers()["content-type"]).toBe("audio/mpeg");
    expect(ok.headers()["content-disposition"]).toContain('attachment; filename="Sample video for tests.mp3"');
    expect(await ok.text()).toBe("fake mp3 for jNQXAC9IVRw");

    await page.goto("/studio/download/file?v=jNQXAC9IVRw&f=exe");
    await expect(page).toHaveURL(/\/studio\/download\?v=jNQXAC9IVRw&error=/);
    await expect(page.locator("main").getByRole("alert")).toHaveText("That link or format isn't valid.");
    await expect(page.getByLabel("YouTube link")).toHaveValue("https://www.youtube.com/watch?v=jNQXAC9IVRw");
  });
});
