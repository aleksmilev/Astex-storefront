import { expect, test } from "@playwright/test";
import { adminLogin } from "../helpers/admin";
import { ADMIN_BASE } from "../helpers/env";
import { uniqueEmail } from "../helpers/mail";
import { go } from "../helpers/page";

// Fixed names: the database is reset before every run, and a restarted worker must find the same names.
const WHO = {
  site: "E2E Сайт",
  question: "E2E Въпрос",
  contact: "E2E Контакт",
};

test.describe("Lead forms (each creates an inquiry that the admin sees)", () => {
  test("website request: a package button preselects the type", async ({
    page,
  }) => {
    const email = uniqueEmail("site");
    await go(page, "/izrabotka-na-saitove");
    await page.getByRole("link", { name: "Искам оферта" }).nth(2).click(); // the online-shop package
    await expect(
      page.getByRole("combobox", { name: "Какъв сайт ви трябва" }),
    ).toHaveValue(/shop|magazin|store/i);
    const form = page.locator("astex-website-form");
    await form.getByRole("textbox", { name: "Име и фамилия" }).fill(WHO.site);
    await form.getByRole("textbox", { name: "Имейл", exact: true }).fill(email);
    await form
      .getByRole("textbox", { name: "Описание" })
      .fill("Искаме онлайн магазин за продажба на компютърна техника.");
    await form.getByRole("button", { name: "Изпрати запитването" }).click();
    await expect(
      page.getByText("Благодарим, че се свързвате с нас."),
    ).toBeVisible();
  });

  test("product question", async ({ page }) => {
    await go(page, "/produkt/synology-diskstation-ds224-ax-1008");
    await page.getByRole("link", { name: "Попитай за наличност" }).click();
    const form = page.locator("astex-product-question-form");
    await form
      .getByRole("textbox", { name: "Име и фамилия" })
      .fill(WHO.question);
    await form
      .getByRole("textbox", { name: "Имейл", exact: true })
      .fill(uniqueEmail("question"));
    await form
      .getByRole("textbox", { name: "Вашият въпрос" })
      .fill("Кога ще има наличност?");
    await form.getByRole("button", { name: /Изпрати/ }).click();
    await expect(page.getByText("Благодарим! Въпросът е приет.")).toBeVisible();
  });

  test("contact form", async ({ page }) => {
    await go(page, "/info/kontakti");
    const form = page.locator("astex-contact-form");
    await form
      .getByRole("textbox", { name: "Име", exact: true })
      .fill(WHO.contact);
    await form
      .getByRole("textbox", { name: "Имейл", exact: true })
      .fill(uniqueEmail("contact"));
    await form
      .getByRole("combobox", { name: "Тема" })
      .selectOption({ index: 1 });
    await form
      .getByRole("textbox", { name: "Съобщение" })
      .fill("Здравейте, работите ли в събота?");
    await form.getByRole("button", { name: /Изпрати/ }).click();
    await expect(form.getByRole("status")).not.toBeEmpty();
  });

  test("the admin sees the three inquiries", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN_BASE}/inquiries`);
    await expect(page.getByRole("table", { name: "запитвания" })).toBeVisible();
    for (const name of [WHO.site, WHO.question, WHO.contact]) {
      await expect(
        page.getByRole("table").getByText(name).first(),
      ).toBeVisible();
    }
  });
});
