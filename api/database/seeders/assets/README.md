# Seed image assets

These 22 files are copied unchanged from `demo/assets/`. They illustrate the 34 demo products, the 3 office
packs and the home / info page promos, and **they are placeholders until real photography is available**.

- Source: the static demo in this repository (`demo/assets/`). The demo carries no licence or credit notes
  for them, so their origin and usage rights are not documented here. Confirm that before launch and replace
  them with owned or licensed photos.
- Product and pack images are read by `CatalogSeeder` and `PackSeeder`, which store them with `ImageStorage`
  (content-hashed names) and generate the WebP variants.
- `hero.webp`, `server.webp` and `software.webp` are WebP copies of the home images (segment 16, smaller downloads). `web.jpg` and `software.png` are used by the home and info page content seeded in segment 06.
