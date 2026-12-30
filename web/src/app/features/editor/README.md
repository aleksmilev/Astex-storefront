# Visual editor: storefront hooks

The visual editor (segment 15) is a lazy chunk that only admins load. It finds what is editable through
`data-*` attributes, never through component internals. Keep these hooks when you change a template.

| Hook                                                                                                           | Where                                                                                                                                                                                                   | Used for                                                                |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `data-cms-group="<groupId>"`                                                                                   | The host element of every content-registry group (`api/config/content.php`): top bar, logo, footer, hero, strip, `home.top`, `home.promo`, `home.packs`, `home.how`, both info blocks, the contact grid | Group pencil + edit dialog                                              |
| `data-cms-info="<slug>"`                                                                                       | The wrapper of an info page (`/info/:slug`)                                                                                                                                                             | Pencil after its `h1` (page dialog)                                     |
| `data-cms-category="<id>"` + `data-cms-category-name="<name>"`                                                 | The `h1` of a category listing                                                                                                                                                                          | Pencil linking to the Filament category screen                          |
| `data-cms-product="<sku>"`                                                                                     | The root of the product page (it also has `data-product-id`)                                                                                                                                            | Toolbar button «Редактирай продукта»                                    |
| `data-product="<sku>"` + `data-product-id="<id>"` on `astex-product-card`, with a `.product-visual` image area | Every product card                                                                                                                                                                                      | Pencil bottom-left of the image, linking to the Filament product screen |

Rules:

- Exactly one host per group on the page where it is shown. A group whose registry `page` is `home` shows its
  pencil only on `/`; shared groups (`page: null`) on every page. The page key comes from `core/page-key.ts`
  (route data `cmsPage: 'home'`, or `info.<key>` from the resolved info page, e.g. `info.contact`).
- Every registry text renders through `ContentStore.text(key)` and every image through `ContentStore.image(key)`,
  so a save refreshes the page in place.
- `registry-groups.json` mirrors the group ids and pages of `config/content.php`. An API test checks it matches;
  the hooks spec checks the storefront has a host for each group.
