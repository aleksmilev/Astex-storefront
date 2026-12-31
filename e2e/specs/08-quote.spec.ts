import { expect, test } from "@playwright/test";
import { uniqueEmail, waitForMail } from "../helpers/mail";
import { go } from "../helpers/page";

// SKIPPED: this spec reads mail through Mailpit, which was removed from the stack. Re-enable once mail is set up again.
test.skip('a product and a pack in the quote: the pack is "По оферта" and outside the totals; submit gives RQ- and a mail', async ({
  page,
}) => {
  const email = uniqueEmail("quote");

  // A product from a card.
  await go(page, "/katalog/laptopi");
  await page
    .getByRole("button", { name: "Добави в запитване за оферта" })
    .first()
    .click();
  // A pack from the packs page.
  await go(page, "/paketi");
  await page
    .getByRole("link", { name: "Поискай оферта за пакета" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/zapitvane/);

  await expect(page.getByRole("heading", { name: "2 продукта" })).toBeVisible();
  await expect(page.getByText("ПАКЕТ", { exact: true })).toBeVisible();
  await expect(page.getByText("По оферта", { exact: true })).toBeVisible();

  // Totals contain the laptop only: 689,00 + 20 % = 826,80.
  const totals = page
    .getByRole("heading", { name: "Вашата оферта" })
    .locator("xpath=..");
  await expect(totals).toContainText("689,00 €");
  await expect(totals).toContainText("826,80 €");

  await page
    .getByRole("textbox", { name: "Име и фамилия" })
    .fill("Мария Стоянова");
  await page.getByRole("textbox", { name: "Имейл" }).fill(email);
  await page.getByRole("textbox", { name: "Телефон" }).fill("0888123456");
  await page.getByRole("button", { name: "Изпрати запитване" }).click();

  await expect(page.getByText(/RQ-\d+/).first()).toBeVisible();
  const number = (await page.locator("main").innerText()).match(/RQ-\d+/)![0];
  const mail = await waitForMail(email);
  expect(`${mail.Subject}\n${mail.Text}`).toContain(number);
});
