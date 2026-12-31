import { expect, test } from "@playwright/test";
import { addLaptopToCart, fillCheckout } from "../helpers/checkout";
import { uniqueEmail, waitForMail } from "../helpers/mail";
import { go } from "../helpers/page";

test.describe("Checkout as a guest", () => {
  test("delivery adds 5,90 € shipping; pickup is free", async ({ page }) => {
    await addLaptopToCart(page);
    await go(page, "/porachka");

    const summary = page
      .getByRole("heading", { name: "Обобщение" })
      .locator("xpath=..");
    await expect(summary).toContainText("Доставка");
    await expect(summary).toContainText("5,90 € без ДДС");
    await expect(summary).toContainText("833,88 €"); // 689,00 + 5,90 = 694,90 × 1,2

    await page
      .getByRole("combobox", { name: "Начин на доставка" })
      .selectOption({ label: "Вземане от офис" });
    await expect(summary).toContainText("Безплатно");
    await expect(summary).toContainText("826,80 €");
    await expect(summary).not.toContainText("833,88 €");
  });

  // SKIPPED: reads the order mails through Mailpit, which was removed. Re-enable once mail is set up again.
  test.skip("placing the order shows the number, sends both mails and empties the cart", async ({
    page,
  }) => {
    const email = uniqueEmail("guest");
    await addLaptopToCart(page);
    await go(page, "/porachka");
    await fillCheckout(page, { name: "Иван Петров", email });
    await page
      .getByRole("checkbox", { name: "Запознат съм с общите условия." })
      .check();
    await page.getByRole("button", { name: "Потвърди поръчката" }).click();

    await expect(page).toHaveURL(/\/porachka\/potvardena/);
    const number = (await page.locator("main").innerText()).match(
      /AX-\d{7}/,
    )?.[0];
    expect(number, "the confirmation page shows the order number").toBeTruthy();

    // Both mails carry the number: the customer's confirmation and the shop's notification.
    const customerMail = await waitForMail(email);
    expect(`${customerMail.Subject}\n${customerMail.Text}`).toContain(number);
    const shopMail = await waitForMail("shop@astex.localhost", number);
    expect(shopMail.Text).toContain(email);

    await go(page, "/kolichka");
    await expect(page.getByText(/Количката е празна/)).toBeVisible();
  });
});
