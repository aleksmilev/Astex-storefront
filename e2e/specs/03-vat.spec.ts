import { expect, test } from "@playwright/test";
import { go } from "../helpers/page";

test("the VAT switch changes the prices, survives a reload and is already in the SSR HTML", async ({
  page,
}) => {
  await go(page, "/katalog/laptopi");
  const card = page.locator("astex-product-card").first();
  await expect(card).toContainText("689,00 €");
  await expect(page.getByRole("button", { name: "без ДДС" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "с ДДС", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "с ДДС", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  // 689,00 × 1,2 = 826,80
  await expect(card).toContainText("826,80 €");

  await page.reload();
  await expect(
    page.getByRole("button", { name: "с ДДС", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("astex-product-card").first()).toContainText(
    "826,80 €",
  );

  // The server renders the chosen mode: no JavaScript needed to see the with-VAT price.
  const html = await (
    await page.context().request.get("/katalog/laptopi")
  ).text();
  expect(html).toContain("826,80");

  // And back.
  await page.getByRole("button", { name: "без ДДС" }).click();
  await expect(page.locator("astex-product-card").first()).toContainText(
    "689,00 €",
  );
});
