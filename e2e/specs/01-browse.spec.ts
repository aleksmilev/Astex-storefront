import { expect, test } from "@playwright/test";
import { go } from "../helpers/page";

test.describe("Browse", () => {
  test("home sections render", async ({ page }) => {
    await go(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Top products, packs and promotions are on the home page.
    await expect(
      page.getByRole("button", { name: "Добави в количката" }).first(),
    ).toBeVisible();
    expect(
      await page.getByRole("button", { name: "Добави в количката" }).count(),
    ).toBeGreaterThanOrEqual(8);
    await expect(
      page.getByRole("link", { name: /Готови пакети/ }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Промоции" }).first(),
    ).toBeVisible();
  });

  test("mega menu opens and Esc closes it", async ({ page }) => {
    await go(page, "/");
    const trigger = page.getByRole("button", { name: "Категории" });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("link", { name: "Лаптопи" }).first(),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("category filters, chips, sort and the URL", async ({ page }) => {
    await go(page, "/katalog/laptopi");
    await expect(
      page.getByRole("heading", { name: "Лаптопи", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("9 от 9 продукта")).toBeVisible();

    // Brand filter: URL and result count follow, other facet counts update.
    await page.getByRole("checkbox", { name: /^Dell/ }).check();
    await expect(page).toHaveURL(/marka=dell/);
    await expect(page.getByText("2 от 9 продукта")).toBeVisible();

    // Price filter adds a second chip.
    await page.getByRole("checkbox", { name: /^500–999 €/ }).check();
    await expect(page).toHaveURL(/tsena=/);
    await expect(page.getByText(/от 9 продукта/)).toBeVisible();

    // A chip removes exactly its filter.
    await page.getByRole("button", { name: "Премахни филтър Dell" }).click();
    await expect(page).not.toHaveURL(/marka=dell/);
    await expect(page).toHaveURL(/tsena=500-999/);

    // Clear all, then sort: the sort is part of the URL and the cheapest laptop comes first.
    await page.getByRole("button", { name: "Изчисти" }).click();
    await expect(page.getByText("9 от 9 продукта")).toBeVisible();
    await page
      .getByRole("combobox", { name: "Подреди по" })
      .selectOption({ label: "Цена: от ниска към висока" });
    await expect(page).toHaveURL(/sort=/);
    await expect(page.locator("astex-product-card").first()).toContainText(
      "429,00 €",
    );
  });

  test("pagination on the full catalog keeps the URL", async ({ page }) => {
    await go(page, "/katalog");
    await page.getByRole("link", { name: "Страница 2" }).click();
    await expect(page).toHaveURL(/stranitsa=2/);
    await expect(page.locator("astex-product-card").first()).toBeVisible();
  });
});
