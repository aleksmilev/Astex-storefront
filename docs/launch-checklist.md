# Astex launch checklist

Work in progress: segment 16 adds one section per task. Task 16.9 wrote the accessibility part; 16.10 adds configuration, first-deploy data, the restore drill and the open business decisions.

## Accessibility

### Automated: axe-core (`e2e/specs/15-accessibility.spec.ts`)

Run on the prod-like stack with WCAG 2.0/2.1 A and AA rules. Serious and critical violations fail the test; moderate and minor ones are printed in the log (none were reported at the last run).

| Page or state | Result |
|---|---|
| Home, category, product, quote, login, register, info | 0 serious/critical |
| Cart and checkout (with a product in the cart), profile | 0 serious/critical |
| Category with the filter panel open (mobile width) | 0 serious/critical |
| Mega menu open | 0 serious/critical |
| Visual editor dialog open | 0 serious/critical |

Found by axe and fixed in 16.7/16.9:

| Finding | Fix |
|---|---|
| `label-content-name-mismatch`: header logo, cart/favorites links with a count badge, account link | The logo has no `aria-label` (its name is its visible text). The badge number is drawn by CSS (`data-count`), so the link name «Количка (n)» contains the visible «Количка». The account link is named «Профил: <име>». |
| `nested-interactive`: the image upload zone in the editor was a `role=button` with a button inside | The zone is only a drop target now; «Избери файл» is its single control. |

Contrast: the lime tag text stays dark on lime and passes the `color-contrast` rule on every page above.

### Automated keyboard walkthrough (`e2e/specs/16-keyboard.spec.ts`)

Run with the keyboard only (Tab, Enter, Space, Esc) in Chromium.

| Control | Result |
|---|---|
| Skip link «Към основното съдържание» | First Tab stop; Enter puts focus on `main#main-content`; the next Tab stays in the content. Pass. |
| Mega menu | Enter opens (`aria-expanded=true`); Esc closes and focus returns to «Категории». Pass. |
| Header popover (cart) | Enter opens; Esc closes and focus returns to the cart link. Pass. |
| VAT switch | Space toggles; `aria-pressed` follows on both buttons. Pass. |
| Filters and chips | Space checks a filter (URL updates); Enter on the chip removes it. Pass. |
| Quantity stepper (product page) | Enter changes the quantity and the total; focus stays on the button; minus is disabled at 1. Pass. |
| Editor dialog | Focus stays in the modal dialog over 25 Tab presses; Esc closes it and returns focus to the pencil. Pass. |
| Focus indicator | All 25 first Tab stops on the home page show an outline or a ring (the search field shows it on its form). Pass. |
| Announcements | The add-to-cart toast is a `role=status` region; empty checkout fields get `aria-invalid` and a described error plus a `role=alert`. Pass. |

No application fix was needed for the keyboard checks.

### Still manual (needs a person)

- [ ] Screen-reader spot check with NVDA (Windows) or Orca (Linux): add to cart (toast announced), filter chips, checkout errors. The automated checks above prove the right roles and attributes exist; they cannot prove how a reader speaks them.
- [ ] Keyboard pass in Safari and Firefox (the automated run is Chromium only).
- [ ] The wording of the checkout and form error messages, reviewed by a Bulgarian speaker.
