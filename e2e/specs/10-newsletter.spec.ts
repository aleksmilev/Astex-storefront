import { expect, test } from "@playwright/test";
import { linkIn, uniqueEmail, waitForMail } from "../helpers/mail";
import { go } from "../helpers/page";

// SKIPPED: this spec reads mail through Mailpit, which was removed from the stack. Re-enable once mail is set up again.
test.skip("subscribe, confirm from the mail, see the confirmed page", async ({
  page,
}) => {
  const email = uniqueEmail("news");
  await go(page, "/");
  await page.getByRole("textbox", { name: "Имейл за бюлетина" }).fill(email);
  await page.getByRole("button", { name: "Абонирай се" }).click();

  const mail = await waitForMail(email);
  const link = linkIn(mail, "/newsletter/confirm");
  await page.goto(link);
  await expect(page).toHaveURL(/\/abonament\?status=confirmed/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
