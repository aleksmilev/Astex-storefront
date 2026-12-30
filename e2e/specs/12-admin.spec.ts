import { expect, test } from "@playwright/test";
import {
  adminLogin,
  archiveProduct,
  openProductEdit,
  productId,
  saveForm,
} from "../helpers/admin";
import { loginAsCustomer } from "../helpers/account";
import { placeOrder } from "../helpers/checkout";
import { ADMIN_BASE, CUSTOMER } from "../helpers/env";
import { go } from "../helpers/page";

// These tests change shared data (price, name, archive, order status); a retry would meet the changed state.
test.describe.configure({ mode: "serial", retries: 0 });

test.describe("Admin", () => {
  test("a price change shows on the storefront card after a reload", async ({
    page,
    request,
  }) => {
    await adminLogin(page);
    await openProductEdit(page, await productId(request, "AX-1007"));
    await page.getByRole("tab", { name: "Цени" }).click();
    await page.getByRole("textbox", { name: /Цена без ДДС/ }).fill("123,45");
    await saveForm(page);

    const res = await request.get("/api/products?per_page=100");
    const body = (await res.json()) as {
      data: { sku: string; slug: string }[];
    };
    const slug = body.data.find((p) => p.sku === "AX-1007")!.slug;
    await go(page, `/produkt/${slug}`);
    await expect(page.locator("#product-detail")).toContainText(
      /123,45 €\s*без ДДС/,
    );
  });

  test("renaming a product keeps the old URL alive with a 301", async ({
    page,
    request,
  }) => {
    const id = await productId(request, "AX-1006");
    const before = (
      (await (await request.get("/api/products?per_page=100")).json()) as {
        data: { sku: string; slug: string }[];
      }
    ).data.find((p) => p.sku === "AX-1006")!.slug;

    await adminLogin(page);
    await openProductEdit(page, id);
    await page
      .getByRole("textbox", { name: /Име на продукта/ })
      .fill("Brother MFC-L2860DW A4 – преименуван");
    await saveForm(page);

    const old = await request.get(`/produkt/${before}`, { maxRedirects: 0 });
    expect(old.status()).toBe(301);
    expect(old.headers()["location"]).toContain("preimenuvan");
  });

  test("archiving a product makes its storefront URL a 404", async ({
    page,
    request,
  }) => {
    const id = await productId(request, "AX-1012");
    await adminLogin(page);
    await archiveProduct(page, id);
    const res = await request.get(
      "/produkt/logitech-mk270-wireless-combo-ax-1012",
    );
    expect(res.status()).toBe(404);
  });

  test("processing an order shows the new status and the shipment number to the customer", async ({
    page,
    browser,
  }) => {
    const customer = await browser.newContext({ ignoreHTTPSErrors: true });
    const shop = await customer.newPage();
    await loginAsCustomer(shop, CUSTOMER.email, CUSTOMER.password);
    const number = await placeOrder(shop, {
      name: CUSTOMER.name,
      email: CUSTOMER.email,
    });

    await adminLogin(page);
    await page.goto(`${ADMIN_BASE}/orders`);
    await page
      .getByRole("link", { name: `#${number}` })
      .first()
      .click();
    await page.getByRole("combobox", { name: "Статус" }).click();
    await page.getByRole("option", { name: "Изпратена" }).click();
    await page
      .getByRole("textbox", { name: /Номер на пратка/ })
      .fill("SPEEDY-123456");
    await saveForm(page);

    await go(shop, `/profil/porachki/${number}`);
    await expect(shop.locator("main")).toContainText("Изпратена");
    await expect(shop.locator("main")).toContainText("SPEEDY-123456");
    await customer.close();
  });

  test("the orders CSV export starts with a BOM", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN_BASE}/orders`);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Експорт CSV" }).click();
    const file = await (await download).createReadStream();
    const first = await new Promise<Buffer>((resolve) =>
      file!.once("data", (c) => resolve(c as Buffer)),
    );
    expect([...first.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  test("the audit log lists the actions", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN_BASE}/audit-logs`);
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("table").getByRole("row")).not.toHaveCount(1);
    await expect(page.getByRole("table")).toContainText(
      /AX-1007|AX-1006|AX-1012|Lenovo|поръчка|Поръчка/i,
    );
  });
});
