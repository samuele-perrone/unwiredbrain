import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalScroll, signIn } from "./helpers";

// The standalone Mac YouTube tool (tools/youtube-download), started by playwright.config.ts with UB_YTDLP_FAKE=1.
const TOOL = "http://127.0.0.1:4546";

test.describe("YouTube download tool (Mac)", () => {
  test("takes a link and offers video and audio downloads", async ({ page }) => {
    await page.goto(`${TOOL}/`);
    await expect(page.getByRole("heading", { name: "YouTube download" })).toBeVisible();
    const input = page.getByLabel("YouTube link");

    await input.fill("https://vimeo.com/12345");
    await page.getByRole("button", { name: "Get formats" }).click();
    await expect(page.getByRole("alert")).toHaveText(/doesn't look like a YouTube video link/);

    await input.fill("https://youtu.be/jNQXAC9IVRw?si=share");
    await page.getByRole("button", { name: "Get formats" }).click();
    const formats = page.getByRole("region", { name: "Download formats" });
    await expect(formats.getByRole("heading", { name: "Sample video for tests" })).toBeVisible();
    await expect(page.getByRole("alert")).toBeHidden();
    await expect(formats.getByText("Unwired Brain · 3:32")).toBeVisible();
    // Only the sizes the video has (fake: up to 1080p), plus best and WebM.
    for (const name of ["MP4 · Best", "MP4 · 1080p", "MP4 · 720p", "MP4 · 360p", "WebM · Best", "MP3", "M4A", "Opus", "WAV"])
      await expect(formats.getByRole("link", { name: new RegExp(`^${name.replace(/[.·]/g, "\\$&")}`) })).toBeVisible();
    await expect(formats.getByRole("link", { name: /4K/ })).toHaveCount(0);
    await expect(formats.getByRole("link", { name: /^MP3/ })).toHaveAttribute("href", "/api/file?v=jNQXAC9IVRw&f=mp3");
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test("trims to the chosen start and end", async ({ page, request }) => {
    await page.goto(`${TOOL}/`);
    await page.getByLabel("YouTube link").fill("https://youtu.be/jNQXAC9IVRw");
    await page.getByRole("button", { name: "Get formats" }).click();
    const formats = page.getByRole("region", { name: "Download formats" });
    const trim = formats.getByRole("group", { name: "Trim (optional)" });
    await expect(trim).toBeVisible();
    await expect(trim.getByLabel("End")).toHaveAttribute("placeholder", "3:32 (end)");
    const mp3 = formats.getByRole("link", { name: /^MP3/ });

    await trim.getByLabel("Start").fill("1:23");
    await trim.getByLabel("End").fill("2:05.5");
    await expect(trim.getByText("Downloads 1:23 to 2:05.5 (0:42.5) only.")).toBeVisible();
    await expect(mp3).toHaveAttribute("href", "/api/file?v=jNQXAC9IVRw&f=mp3&from=83&to=125.5");
    await expectAccessible(page);

    // Wrong order: explained, and the download doesn't start.
    await trim.getByLabel("End").fill("1:00");
    await expect(trim.getByText("The end has to be after the start.")).toBeVisible();
    await expect(trim.getByLabel("Start")).toHaveAttribute("aria-invalid", "true");
    await mp3.click();
    await expect(page).toHaveURL(`${TOOL}/`);
    await expect(trim.getByLabel("Start")).toBeFocused();

    // Start only, then empty again: whole video.
    await trim.getByLabel("End").fill("");
    await expect(mp3).toHaveAttribute("href", "/api/file?v=jNQXAC9IVRw&f=mp3&from=83");
    await trim.getByLabel("Start").fill("");
    await expect(mp3).toHaveAttribute("href", "/api/file?v=jNQXAC9IVRw&f=mp3");
    await expectNoHorizontalScroll(page);

    const clip = await request.get(`${TOOL}/api/file?v=jNQXAC9IVRw&f=mp4-720&from=83&to=125.5`);
    expect(clip.headers()["content-disposition"]).toContain('filename="Sample video for tests (1m23s-2m05s).mp4"');
    expect(await clip.text()).toBe("fake mp4-720 for jNQXAC9IVRw from 83 to 125.5");
    await page.goto(`${TOOL}/api/file?v=jNQXAC9IVRw&f=mp3&from=2:00&to=1:00`);
    await expect(page.getByRole("alert")).toHaveText("The end has to be after the start.");
  });

  test("sends the file as a download and explains bad requests", async ({ page, request }) => {
    const ok = await request.get(`${TOOL}/api/file?v=jNQXAC9IVRw&f=mp3`);
    expect(ok.status()).toBe(200);
    expect(ok.headers()["content-type"]).toBe("audio/mpeg");
    expect(ok.headers()["content-disposition"]).toContain('attachment; filename="Sample video for tests.mp3"');
    expect(await ok.text()).toBe("fake mp3 for jNQXAC9IVRw");

    await page.goto(`${TOOL}/api/file?v=jNQXAC9IVRw&f=exe`);
    await expect(page).toHaveURL(/\/\?v=jNQXAC9IVRw&error=/);
    await expect(page.getByRole("alert")).toHaveText("That link or format isn't valid.");
    await expect(page.getByLabel("YouTube link")).toHaveValue("https://www.youtube.com/watch?v=jNQXAC9IVRw");
  });

  test("only answers this computer, and only its own page can quit it", async ({ page, request }) => {
    expect((await request.get(`${TOOL}/`, { headers: { Host: "evil.example" } })).status()).toBe(403);
    expect((await request.post(`${TOOL}/api/info`)).status()).toBe(405);
    // Another website's form can't stop the tool (the real Quit is checked by hand: it would stop the test server).
    expect((await request.post(`${TOOL}/api/quit`)).status()).toBe(403);
    expect((await request.post(`${TOOL}/api/quit`, { headers: { Origin: "https://evil.example" } })).status()).toBe(403);
    // The open tab keeps the app alive with a ping, and offers Quit.
    expect((await request.get(`${TOOL}/api/ping`)).status()).toBe(204);
    await page.goto(`${TOOL}/`);
    await expect(page.getByRole("button", { name: "Quit" })).toBeVisible();
  });

  test("is gone from the live studio", async ({ page }) => {
    await signIn(page);
    expect((await page.goto("/studio/download"))?.status()).toBe(404);
  });
});
