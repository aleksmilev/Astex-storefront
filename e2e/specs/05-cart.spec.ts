import { expect, test } from "@playwright/test";
import { adminLogin, archiveProduct, productId } from "../helpers/admin";
import { go } from "../helpers/page";

// This spec archives a product: a retry would find it already archived.
test.describe.configure({ retries: 0 });

const LAPTOP = "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001";

test.describe("Cart", () => {
  test("quantity, removal, summary and recommendations", async ({ page }) => {
    await go(page, LAPTOP);
    await page
      .getByRole("button", { name: "Добави в количката" })
      .first()
      .click();
    await expect(page.getByRole("link", { name: "Количка (1)" })).toBeVisible();
    await go(page, "/kolichka");

    await expect(
      page.getByRole("heading", { name: "Количка", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("1 продукт във вашата количка")).toBeVisible();

    const summary = page.locator("astex-cart-summary");
    await expect(summary).toContainText("689,00 €");
    await expect(summary).toContainText("ДДС (20%)");
    await expect(summary).toContainText("826,80 €");

    await page.getByRole("button", { name: "Увеличи количеството" }).click();
    await expect(summary).toContainText("1 378,00 €"); // 2 × 689,00
    await expect(summary).toContainText("1 653,60 €");

    // Recommendations are shown and can be added.
    await expect(
      page.getByRole("heading", { name: "Разгледайте още" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: /^Премахни Lenovo ThinkPad/ })
      .click();
    await expect(page.getByText(/Количката е празна/)).toBeVisible();
  });

  test("an archived product shows as unavailable and cannot be ordered", async ({
    page,
    browser,
    request,
  }) => {
    const sku = "AX-1010"; // APC Back-UPS, used by no other spec
    await go(page, "/produkt/apc-back-ups-bx950mi-950-va-ax-1010");
    await page
      .getByRole("button", { name: "Добави в количката" })
      .first()
      .click();
    await expect(page.getByRole("link", { name: "Количка (1)" })).toBeVisible();

    const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const admin = await adminContext.newPage();
    await adminLogin(admin);
    await archiveProduct(admin, await productId(request, sku));
    await adminContext.close();

    await go(page, "/kolichka");
    await expect(page.getByText("Продуктът не е наличен.")).toBeVisible();
    // The line cannot be ordered: the only way on is to remove it.
    await expect(
      page.getByRole("link", { name: "Продължи към поръчка" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: /^Премахни/ }).click();
    await expect(page.getByText("Продуктът не е наличен.")).toHaveCount(0);
  });
});
