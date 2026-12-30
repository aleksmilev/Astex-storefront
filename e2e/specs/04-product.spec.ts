import { expect, test } from "@playwright/test";
import { go } from "../helpers/page";

const LAPTOP = "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001";

test.describe("Product page", () => {
  test("options change the price (+70 €)", async ({ page }) => {
    await go(page, LAPTOP);
    const detail = page.locator("#product-detail");
    await expect(detail).toContainText(/689,00 €\s*без ДДС/);
    await page.getByRole("button", { name: /^32 GB/ }).click();
    await expect(detail).toContainText(/759,00 €\s*без ДДС/);
    await expect(page.getByRole("button", { name: /^32 GB/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("quantity 5 and 10 apply −3 % and −5 %", async ({ page }) => {
    await go(page, LAPTOP);
    const plus = page.getByRole("button", { name: "Увеличи количеството" });
    for (let i = 0; i < 4; i++) await plus.click();
    await expect(
      page.getByText("Общо без ДДС").locator("xpath=following::strong[1]"),
    ).toHaveText("3 341,65 €"); // 5 × 668,33
    for (let i = 0; i < 5; i++) await plus.click();
    await expect(
      page.getByText("Общо без ДДС").locator("xpath=following::strong[1]"),
    ).toHaveText("6 545,50 €"); // 10 × 654,55
  });

  test("add to cart and the favorites toggle", async ({ page }) => {
    await go(page, LAPTOP);
    await page
      .getByRole("button", { name: "Добави в количката" })
      .first()
      .click();
    await expect(page.getByRole("link", { name: "Количка (1)" })).toBeVisible();

    const detail = page.locator("#product-detail");
    await detail.getByRole("button", { name: /Добави в любими/ }).click();
    await expect(page.getByRole("link", { name: "Любими (1)" })).toBeVisible();
    await detail.getByRole("button", { name: /В любими/ }).click();
    await expect(page.getByRole("link", { name: "Любими (0)" })).toBeVisible();
  });

  test("an on-request product asks for availability instead of adding to the cart", async ({
    page,
  }) => {
    await go(page, "/produkt/synology-diskstation-ds224-ax-1008");
    await expect(page.getByText("По заявка").first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Попитай за наличност" }),
    ).toBeVisible();
    await expect(
      page
        .locator("#product-detail")
        .getByRole("button", { name: "Добави в количката" }),
    ).toHaveCount(0);
  });

  test("an unknown slug is a real 404", async ({ page }) => {
    const res = await page.goto("/produkt/nqma-takuv-produkt");
    expect(res?.status()).toBe(404);
  });
});
