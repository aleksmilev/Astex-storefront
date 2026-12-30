import { expect, type Page } from "@playwright/test";
import { go } from "./page";

export const SHIPPING_EX_VAT = "5,90 €";

export async function addLaptopToCart(page: Page): Promise<void> {
  await go(page, "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001");
  await page
    .getByRole("button", { name: "Добави в количката" })
    .first()
    .click();
  await expect(page.getByRole("link", { name: "Количка (1)" })).toBeVisible();
}

export interface Buyer {
  name: string;
  email: string;
  phone?: string;
  city?: string;
  address?: string;
}

/** Fills the checkout form. Existing values (signed-in prefill) are overwritten. */
export async function fillCheckout(page: Page, buyer: Buyer): Promise<void> {
  await page.getByRole("textbox", { name: "Име и фамилия" }).fill(buyer.name);
  await page.getByRole("textbox", { name: "Имейл" }).fill(buyer.email);
  await page
    .getByRole("textbox", { name: "Телефон" })
    .fill(buyer.phone ?? "0888123456");
  await page.getByRole("textbox", { name: "Град" }).fill(buyer.city ?? "София");
  await page
    .getByRole("textbox", { name: "Адрес за доставка" })
    .fill(buyer.address ?? "ул. Тестова 1");
}

/** Places a one-laptop order through the checkout form and returns its number. The caller may be signed in. */
export async function placeOrder(page: Page, buyer: Buyer): Promise<string> {
  await addLaptopToCart(page);
  await go(page, "/porachka");
  await fillCheckout(page, buyer);
  await page
    .getByRole("checkbox", { name: "Запознат съм с общите условия." })
    .check();
  await page.getByRole("button", { name: "Потвърди поръчката" }).click();
  await expect(page).toHaveURL(/\/porachka\/potvardena/);
  const number = (await page.locator("main").innerText()).match(
    /AX-\d{7}/,
  )?.[0];
  if (!number) throw new Error("the confirmation page shows no order number");
  return number;
}
