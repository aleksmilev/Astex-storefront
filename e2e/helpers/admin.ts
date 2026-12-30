import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { ADMIN, ADMIN_BASE } from "./env";

/** Logs in at the admin host (Filament). The session cookie is shared with the storefront (.astex.localhost). */
export async function adminLogin(page: Page): Promise<void> {
  await page.goto(`${ADMIN_BASE}/login`);
  await page.getByRole("textbox", { name: /Имейл/ }).fill(ADMIN.email);
  await page.getByRole("textbox", { name: /Парола/ }).fill(ADMIN.password);
  await page.getByRole("button", { name: "Вход" }).click();
  await expect(
    page.getByRole("heading", { name: "Табло", level: 1 }),
  ).toBeVisible();
}

/** Database id of a product, found through the public catalog API. */
export async function productId(
  request: APIRequestContext,
  sku: string,
): Promise<number> {
  const res = await request.get("/api/products?per_page=100");
  const body = (await res.json()) as { data: { id: number; sku: string }[] };
  const found = body.data.find((p) => p.sku === sku);
  if (!found) throw new Error(`product ${sku} not found in the catalog`);
  return found.id;
}

export async function openProductEdit(page: Page, id: number): Promise<void> {
  await page.goto(`${ADMIN_BASE}/products/${id}/edit`);
  await expect(
    page.getByRole("heading", { name: "Редактиране на продукт" }),
  ).toBeVisible();
}

export async function saveForm(page: Page): Promise<void> {
  // Filament saves through a Livewire request; the notification wording differs between pages, so wait for the request.
  const saved = page.waitForResponse(
    (r) => r.url().includes("/livewire") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Запази" }).click();
  expect((await saved).ok()).toBe(true);
  await page.waitForLoadState("networkidle");
}

/** Archives a product from its edit page (confirms the modal). */
export async function archiveProduct(page: Page, id: number): Promise<void> {
  await openProductEdit(page, id);
  await page.getByRole("button", { name: "Архивирай" }).click();
  await page
    .locator(".fi-modal-window")
    .getByRole("button", { name: /Архивирай|Потвърди/ })
    .click();
  await expect(page.getByText(/архивиран/i).first()).toBeVisible();
}
