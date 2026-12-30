import { expect, test, type Page } from "@playwright/test";
import { adminLogin } from "../helpers/admin";
import { go } from "../helpers/page";

/** Presses Tab until `locator` has focus (at most `max` presses), so tests do not depend on the exact tab count. */
async function tabTo(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  max = 40,
): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (
      await locator
        .evaluate((el) => el === document.activeElement)
        .catch(() => false)
    )
      return;
    await page.keyboard.press("Tab");
  }
  throw new Error("the element was not reached with Tab");
}

test.describe("Keyboard walkthrough (rule 15)", () => {
  test("skip link is the first stop and moves focus to the main content", async ({
    page,
  }) => {
    await go(page, "/katalog/laptopi");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Към основното съдържание" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main-content")).toBeFocused();
    await page.keyboard.press("Tab");
    // The next stop is inside the main content, not back in the header.
    expect(
      await page.evaluate(() => !!document.activeElement?.closest("main")),
    ).toBe(true);
  });

  test("mega menu: Enter opens, Esc closes and returns focus to the trigger", async ({
    page,
  }) => {
    await go(page, "/");
    const trigger = page.getByRole("button", { name: "Категории" });
    await tabTo(page, trigger);
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("header popover: opens from the cart link, Esc closes and focus returns", async ({
    page,
  }) => {
    await go(page, "/");
    const cart = page.getByRole("link", { name: /^Количка/ }).first();
    await tabTo(page, cart);
    await page.keyboard.press("Enter");
    await expect(cart).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(cart).toHaveAttribute("aria-expanded", "false");
    await expect(cart).toBeFocused();
  });

  test("VAT switch works with Space and keeps aria-pressed in step", async ({
    page,
  }) => {
    await go(page, "/katalog/laptopi");
    const withVat = page.getByRole("button", { name: "с ДДС", exact: true });
    await tabTo(page, withVat);
    await page.keyboard.press("Space");
    await expect(withVat).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "без ДДС" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.keyboard.press("Space"); // already pressed: stays pressed
    await expect(withVat).toHaveAttribute("aria-pressed", "true");
  });

  test("filters and chips are reachable and usable without a mouse", async ({
    page,
  }) => {
    await go(page, "/katalog/laptopi");
    const dell = page.getByRole("checkbox", { name: /^Dell/ });
    await tabTo(page, dell, 80);
    await page.keyboard.press("Space");
    await expect(page).toHaveURL(/marka=dell/);
    const chip = page.getByRole("button", { name: "Премахни филтър Dell" });
    await tabTo(page, chip, 80);
    await page.keyboard.press("Enter");
    await expect(page).not.toHaveURL(/marka=dell/);
  });

  test("quantity steppers on the product page work with Enter and announce a disabled minimum", async ({
    page,
  }) => {
    await go(page, "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001");
    const minus = page.getByRole("button", { name: "Намали количеството" });
    const plus = page.getByRole("button", { name: "Увеличи количеството" });
    await expect(minus).toBeDisabled();
    await tabTo(page, plus, 80);
    const total = page
      .locator("#product-detail")
      .getByText("Общо без ДДС")
      .locator("xpath=following::strong[1]");
    await page.keyboard.press("Enter");
    await expect(total).toHaveText("1 378,00 €");
    await expect(plus).toBeFocused(); // focus stays on the stepper after the update
    await page.keyboard.press("Enter");
    await expect(total).toHaveText("2 067,00 €");
    await expect(minus).toBeEnabled();
  });

  test("the visual editor dialog traps focus, closes with Esc and returns focus to the pencil", async ({
    page,
  }) => {
    await adminLogin(page);
    await go(page, "/");
    await page.locator('[data-cms-group="home.hero"]').hover();
    const pencil = page.getByRole("button", {
      name: "Редактирай: Основен банер",
    });
    await pencil.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Основен банер" });
    await expect(dialog).toBeVisible();
    // Tab many times: focus never leaves the dialog.
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      // A modal dialog may hand focus to the browser UI (body), never to the page behind it.
      expect(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            !!document.activeElement?.closest("dialog"),
        ),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(pencil).toBeFocused();
  });

  test("every focused control has a visible focus indicator on the home page", async ({
    page,
  }) => {
    await go(page, "/");
    const missing: string[] = [];
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        // The search field shows its ring on the surrounding form (:focus-within).
        const t =
          el.closest("form") && el.tagName === "INPUT"
            ? getComputedStyle(el.closest("form") as HTMLElement)
            : s;
        const outline =
          (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) ||
          (t.outlineStyle !== "none" && parseFloat(t.outlineWidth) > 0);
        const shadow = s.boxShadow !== "none" || t.boxShadow !== "none";
        return {
          name: `${el.tagName.toLowerCase()} ${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}`,
          ok: outline || shadow,
        };
      });
      if (info && !info.ok) missing.push(info.name);
    }
    expect(missing).toEqual([]);
  });

  test("announcements: the add-to-cart toast is a live status; checkout errors are tied to their fields", async ({
    page,
  }) => {
    await go(page, "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001");
    await page
      .getByRole("button", { name: "Добави в количката" })
      .first()
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Добавено в количката" }),
    ).toBeVisible();

    await go(page, "/porachka");
    await page.getByRole("button", { name: "Потвърди поръчката" }).click();
    const name = page.getByRole("textbox", { name: "Име и фамилия" });
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(/\S/); // the error text is linked with aria-describedby
    await expect(page.getByRole("alert").first()).toBeVisible();
  });
});
