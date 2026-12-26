Astex demo admin panel
======================

Open:    demo/admin/portal.html  (works from file:// or any static server, e.g. `python3 -m http.server` in demo/)
Login:   admin@test.com / 123456   (cosmetic: the login is simulated in the browser, it is not security)

What it does
- Visual editor: log in, then browse the normal storefront pages. Pencil buttons appear on editable blocks
  (header, hero, home sections, footer, info pages, product cards). "Потребителски изглед" hides them (?preview=1).
- Manage (admin/manage.html): Products, Categories, Home page, Promotions, Packs, Orders, Requests.
- Account (admin/account.html): change password, export / import / reset demo data, audit log.
- Orders placed and requests sent on the storefront appear in the admin. Add ?dev=1 to the Orders tab for sample data.

How it is stored
- Everything lives in localStorage (keys start with `astex-`). Admin edits are overrides in `astex-cms`,
  layered over the generated catalog.js at load time by cms-runtime.js. Delete `astex-cms` to return to the baseline.
- Uploaded images are shrunk to small WebP data URLs (browser storage is ~5 MB).

Reset: Account -> "Нулиране на админ данните".
Tests for the pure logic: `node tests/cms-core.test.js`
