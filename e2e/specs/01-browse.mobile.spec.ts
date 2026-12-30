import { expect, test } from "@playwright/test";
import { go } from "../helpers/page";

test("mobile: the filter panel opens, filters and Esc closes it", async ({
  page,
}) => {
  await go(page, "/katalog/laptopi");
  const toggle = page.getByRole("button", { name: /^Филтри/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("checkbox", { name: /^Dell/ }).check();
  await expect(page).toHaveURL(/marka=dell/);
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});
