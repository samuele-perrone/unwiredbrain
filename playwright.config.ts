import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
export const TOOL_PORT = 4546;

// Real screen sizes (CSS pixels) of the devices Sam uses, rendered with WebKit (Safari's engine).
const iPhone17Pro = {
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
  defaultBrowserType: "webkit" as const,
};
const iPadMini = {
  viewport: { width: 744, height: 1133 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (iPad; CPU OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
  defaultBrowserType: "webkit" as const,
};

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "iphone-17-pro", use: iPhone17Pro },
    { name: "ipad-mini", use: iPadMini },
    { name: "desktop-safari", use: { ...devices["Desktop Safari"] } },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [{
    // Production build against a fixture: no real database, AI or social accounts.
    // Readers' likes/stars/accounts go to a throwaway file, emptied at the start of each run.
    command: `rm -rf .data/e2e-social.json .data/e2e-social.json.lock && npm run build && npx next start -H 127.0.0.1 -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/privacy`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      UB_DATA_FILE: "tests/fixtures/db.json",
      UB_SOCIAL_FILE: ".data/e2e-social.json",
      UB_TEST_LOGIN: "1",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      DATABASE_URL: "",
      AI_GATEWAY_API_KEY: "",
      VERCEL_OIDC_TOKEN: "",
      X_CLIENT_ID: "",
      META_APP_ID: "",
      NEXT_PUBLIC_ADSENSE_CLIENT: "",
      NEXT_PUBLIC_SUBSTACK_URL: "https://unwiredbrain-e2e.substack.com",
      STUDIO_PASSWORD: "e2e-password",
      AUTH_SECRET: "e2e-secret",
      APP_URL: `http://127.0.0.1:${PORT}`,
    },
  },
  {
    // The standalone Mac YouTube tool, with a canned video (YouTube is never called).
    command: "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/youtube-download/server.ts",
    url: `http://127.0.0.1:${TOOL_PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: { PORT: String(TOOL_PORT), UB_YTDLP_FAKE: "1", NO_OPEN: "1" },
  }],
});