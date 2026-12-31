import { expect, test } from "@playwright/test";
import { login, loginAsCustomer } from "../helpers/account";
import { linkIn, uniqueEmail, waitForMail } from "../helpers/mail";
import { go } from "../helpers/page";

// One account is created, verified, used and changed along the way, so the steps share state.
test.describe.configure({ mode: "serial", retries: 0 });

const email = uniqueEmail("account");
const password = "first-password-1";
const newPassword = "second-password-2";

// SKIPPED: the steps share one account that is registered and reset through Mailpit, which was removed.
// Re-enable once mail is set up again.
test.describe.skip("Accounts", () => {
  test("register and verify the e-mail from the Mailpit link", async ({
    page,
  }) => {
    await go(page, "/registratsia");
    await page
      .getByRole("textbox", { name: "Име и фамилия" })
      .fill("Нов Клиент");
    await page.getByRole("textbox", { name: "Имейл" }).fill(email);
    await page
      .getByRole("textbox", { name: "Парола", exact: true })
      .fill(password);
    await page
      .getByRole("textbox", { name: "Повторете паролата" })
      .fill(password);
    await page.getByRole("button", { name: "Създай профил" }).click();
    await expect(page).toHaveURL(/\/profil/);

    const mail = await waitForMail(email, "имейл");
    await page.goto(linkIn(mail, "/verify"));
    await go(page, "/profil");
    await expect(page.getByText("Нов Клиент").first()).toBeVisible();
  });

  test("logout, then login works with the right password", async ({ page }) => {
    await login(page, email, password);
    await expect(page).toHaveURL(/\/profil/);
    await page.getByRole("button", { name: "Изход" }).click();
    await expect(page).not.toHaveURL(/\/profil/);
    await go(page, "/profil");
    await expect(page).toHaveURL(/\/vhod/);
  });

  test("five failed logins block the sixth attempt with a throttle message", async ({
    page,
  }) => {
    const victim = uniqueEmail("nobody"); // another address, so the real account is not locked
    for (let i = 0; i < 5; i++) {
      await login(page, victim, "wrong-password-x");
      await expect(page.getByRole("alert").first()).toBeVisible();
    }
    await login(page, victim, "wrong-password-x");
    await expect(page.getByText(/Твърде много неуспешни опити/)).toBeVisible();
  });

  test("forgot password: reset through the Mailpit link, then log in with the new password", async ({
    page,
  }) => {
    await go(page, "/zabravena-parola");
    await page.getByRole("textbox", { name: "Имейл" }).fill(email);
    await page.getByRole("button", { name: "Изпрати инструкции" }).click();

    const mail = await waitForMail(email, "парол");
    await page.goto(linkIn(mail, "/nova-parola"));
    await page.locator("html[data-app-ready]").waitFor({ state: "attached" });
    await page
      .getByRole("textbox", { name: "Нова парола", exact: true })
      .fill(newPassword);
    await page.getByRole("textbox", { name: /Повторете/ }).fill(newPassword);
    await page.getByRole("button", { name: /Смени|Запази|Задай/ }).click();
    await expect(page.getByText("Паролата е сменена.").first()).toBeVisible();

    // Start from a clean browser: the new password must work on its own.
    await page.context().clearCookies();
    await login(page, email, newPassword);
    await expect(page).toHaveURL(/\/profil/);
  });

  test("profile edit and password change", async ({ page }) => {
    await loginAsCustomer(page, email, newPassword);
    await go(page, "/profil/danni");
    await page.getByRole("textbox", { name: "Телефон" }).fill("0899111222");
    await page.getByRole("textbox", { name: "Град" }).fill("Варна");
    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/me") && r.request().method() !== "GET",
    );
    await page.getByRole("button", { name: "Запази промените" }).click();
    expect((await saved).ok()).toBe(true);
    await go(page, "/profil");
    await expect(page.getByText("0899111222")).toBeVisible();

    await go(page, "/profil/danni");
    const third = "third-password-3";
    await page
      .getByRole("textbox", { name: "Текуща парола" })
      .fill(newPassword);
    await page
      .getByRole("textbox", { name: "Нова парола", exact: true })
      .fill(third);
    await page
      .getByRole("textbox", { name: "Повторете новата парола" })
      .fill(third);
    await page.getByRole("button", { name: "Смени паролата" }).click();
    await expect(page.getByText("Паролата е сменена.").first()).toBeVisible();
  });
});
