import { expect, test } from "@playwright/test";
import { loginAsCustomer } from "../helpers/account";
import { addLaptopToCart } from "../helpers/checkout";
import { CUSTOMER } from "../helpers/env";
import { go } from "../helpers/page";

test("a signed-in customer gets a prefilled checkout and sees the order in the profile", async ({
  page,
}) => {
  await loginAsCustomer(page, CUSTOMER.email, CUSTOMER.password);
  await addLaptopToCart(page);
  await go(page, "/porachka");

  // Name and e-mail come from the account.
  await expect(
    page.getByRole("textbox", { name: "Име и фамилия" }),
  ).toHaveValue(CUSTOMER.name);
  await expect(page.getByRole("textbox", { name: "Имейл" })).toHaveValue(
    CUSTOMER.email,
  );

  await page.getByRole("textbox", { name: "Телефон" }).fill("0888123456");
  await page.getByRole("textbox", { name: "Град" }).fill("Пловдив");
  await page
    .getByRole("textbox", { name: "Адрес за доставка" })
    .fill("ул. Профилна 2");
  await page
    .getByRole("checkbox", { name: "Запознат съм с общите условия." })
    .check();
  await page.getByRole("button", { name: "Потвърди поръчката" }).click();

  await expect(page).toHaveURL(/\/porachka\/potvardena/);
  const number = (await page.locator("main").innerText()).match(
    /AX-\d{7}/,
  )?.[0];
  expect(number).toBeTruthy();

  await go(page, "/profil/porachki");
  await expect(page.getByText(number!)).toBeVisible();
  await page
    .getByRole("link", { name: new RegExp(number!) })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/profil/porachki/${number}`));
  await expect(page.locator("main")).toContainText(number!);
  await expect(
    page.getByText('Lenovo ThinkPad E16 Gen 2 16"').first(),
  ).toBeVisible();
});
