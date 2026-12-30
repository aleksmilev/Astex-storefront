import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminLogin } from "../helpers/admin";
import { loginAsCustomer } from "../helpers/account";
import { addLaptopToCart } from "../helpers/checkout";
import { CUSTOMER } from "../helpers/env";
import { go } from "../helpers/page";

/** Serious and critical violations fail the test; moderate and minor ones are printed in the log. */
async function expectNoSeriousViolations(
  page: Page,
  name: string,
): Promise<void> {
  const results = await new AxeBuilder({
    page: page as unknown as ConstructorParameters<
      typeof AxeBuilder
    >[0]["page"],
  })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const bad = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  const minor = results.violations.filter((v) => !bad.includes(v));
  if (minor.length) {
    console.log(
      `axe (${name}), not blocking: ${minor.map((v) => `${v.id} [${v.impact}] ×${v.nodes.length}`).join(", ")}`,
    );
  }
  expect(
    bad.map(
      (v) =>
        `${v.id} [${v.impact}]: ${v.help} — ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    ),
    `serious/critical axe violations on ${name}`,
  ).toEqual([]);
}

test.describe("Accessibility (axe)", () => {
  const publicPages: [string, string][] = [
    ["home", "/"],
    ["category", "/katalog/laptopi"],
    ["product", "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001"],
    ["quote", "/zapitvane"],
    ["login", "/vhod"],
    ["register", "/registratsia"],
    ["info", "/info/dostavka-i-plashtane"],
  ];

  for (const [name, path] of publicPages) {
    test(name, async ({ page }) => {
      await go(page, path);
      await expectNoSeriousViolations(page, name);
    });
  }

  test("cart and checkout with a product in the cart", async ({ page }) => {
    await addLaptopToCart(page);
    await go(page, "/kolichka");
    await expectNoSeriousViolations(page, "cart");
    await go(page, "/porachka");
    await expectNoSeriousViolations(page, "checkout");
  });

  test("profile", async ({ page }) => {
    await loginAsCustomer(page, CUSTOMER.email, CUSTOMER.password);
    await go(page, "/profil");
    await expectNoSeriousViolations(page, "profile");
  });

  test("category with the filters open (mobile layout)", async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await go(page, "/katalog/laptopi");
    await page.getByRole("button", { name: /^Филтри/ }).click();
    await expectNoSeriousViolations(page, "category-filters-open");
  });

  test("the header popover is open", async ({ page }) => {
    await go(page, "/");
    await page.getByRole("button", { name: "Категории" }).click();
    await expectNoSeriousViolations(page, "mega-menu-open");
  });

  test("the visual editor dialog is open", async ({ page }) => {
    await adminLogin(page);
    await go(page, "/");
    await page.locator('[data-cms-group="home.hero"]').hover();
    await page
      .getByRole("button", { name: "Редактирай: Основен банер" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Основен банер" }),
    ).toBeVisible();
    await expectNoSeriousViolations(page, "editor-dialog");
  });
});
