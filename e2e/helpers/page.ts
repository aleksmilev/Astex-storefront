import type { Page } from "@playwright/test";

/** Opens a page and waits until Angular has hydrated, so clicks are not lost (`data-app-ready` is set in main.ts). */
export async function go(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.locator("html[data-app-ready]").waitFor({ state: "attached" });
}
