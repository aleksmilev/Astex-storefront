import { expect, test } from "@playwright/test";
import { adminLogin } from "../helpers/admin";
import { go } from "../helpers/page";

test.describe.configure({ retries: 0 });

const DEFAULT_TITLE = "Техника за работа. И за всеки ден.";
const NEW_TITLE = "Заглавие от визуалния редактор";

test("an admin edits the hero title on the storefront; guests see it; reset restores the default", async ({
  page,
  browser,
}) => {
  // Admin: log in at the admin host, then open the storefront (the session cookie is shared).
  await adminLogin(page);
  await go(page, "/");
  const hero = page.locator('[data-cms-group="home.hero"]');
  await hero.hover();
  await page.getByRole("button", { name: "Редактирай: Основен банер" }).click();
  const dialog = page.getByRole("dialog", { name: "Основен банер" });
  await dialog.getByRole("textbox", { name: "Заглавие" }).fill(NEW_TITLE);
  await dialog.getByRole("button", { name: "Запази промените" }).click();
  await expect(dialog).toBeHidden();
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText(NEW_TITLE);

  // A fresh guest context sees the new title, and never asks for the editor.
  const guest = await browser.newContext({ ignoreHTTPSErrors: true });
  const guestPage = await guest.newPage();
  const editorRequests: string[] = [];
  guestPage.on("request", (r) => {
    if (/\/api\/editor\/(registry|content|upload)/.test(r.url()))
      editorRequests.push(r.url());
  });
  await go(guestPage, "/");
  await expect(guestPage.getByRole("heading", { level: 1 }).first()).toHaveText(
    NEW_TITLE,
  );
  await expect(
    guestPage.getByRole("button", { name: /^Редактирай:/ }),
  ).toHaveCount(0);
  expect(editorRequests).toEqual([]);

  // Reset to default.
  await hero.hover();
  await page.getByRole("button", { name: "Редактирай: Основен банер" }).click();
  await dialog.getByRole("button", { name: "Върни по подразбиране" }).click();
  await page
    .getByRole("alertdialog")
    .or(page.getByRole("dialog").last())
    .getByRole("button", { name: "Върни", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText(
    DEFAULT_TITLE,
  );

  await go(guestPage, "/");
  await expect(guestPage.getByRole("heading", { level: 1 }).first()).toHaveText(
    DEFAULT_TITLE,
  );
  await guest.close();
});
