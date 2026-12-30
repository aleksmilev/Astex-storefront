import { expect, test } from "@playwright/test";
import { go } from "../helpers/page";

test.describe("Search", () => {
  test('"thinkpad 16" finds AX-1001', async ({ page }) => {
    await go(page, "/");
    await page
      .getByRole("searchbox", { name: "Търсене в магазина" })
      .fill("thinkpad 16");
    await page.getByRole("button", { name: "Търси" }).click();
    await expect(page).toHaveURL(/\/tarsene\?q=thinkpad/);
    await expect(
      page.getByRole("heading", { name: "Резултати от търсене", level: 1 }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", {
          name: 'Lenovo ThinkPad E16 Gen 2 16"',
          exact: true,
        })
        .first(),
    ).toBeVisible();
  });

  test("an empty search goes to the catalog", async ({ page }) => {
    await go(page, "/");
    await page
      .getByRole("searchbox", { name: "Търсене в магазина" })
      .fill("   ");
    await page.getByRole("button", { name: "Търси" }).click();
    await expect(page).toHaveURL(/\/katalog$/);
  });

  test("no results shows the empty state", async ({ page }) => {
    await go(page, "/tarsene?q=zzzzqq");
    await expect(
      page.getByRole("heading", { name: "Няма намерени продукти" }),
    ).toBeVisible();
    await expect(page.getByText("0 от 0 продукта")).toBeVisible();
  });
});
