import { expect, type Page } from "@playwright/test";
import { go } from "./page";

export async function login(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await go(page, "/vhod");
  await page.getByRole("textbox", { name: "Имейл" }).fill(email);
  await page.getByRole("textbox", { name: "Парола" }).fill(password);
  await page.getByRole("button", { name: "Вход", exact: true }).click();
}

export async function loginAsCustomer(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await login(page, email, password);
  await expect(page).toHaveURL(/\/profil/);
}
