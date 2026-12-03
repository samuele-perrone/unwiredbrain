import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** The page must never scroll sideways (the classic mobile layout bug). */
export async function expectNoHorizontalScroll(page: Page) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll, "page is wider than the screen").toBeLessThanOrEqual(width + 1);
}

/** Automated WCAG 2.2 A/AA checks (axe-core). */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}×) e.g. ${v.nodes[0]?.target.join(" ")}`);
  expect(summary, "accessibility violations").toEqual([]);
}

export async function signIn(page: Page) {
  await page.goto("/studio");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Studio password").fill("e2e-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/studio$/);
}
