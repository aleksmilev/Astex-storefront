# Public catalog API

Read-only JSON under `/api`, snake_case keys, money as `{ "ex_vat": cents, "inc_vat": cents }` (integer EUR cents).
Responses carry `Cache-Control: public, max-age=60` and are cached in Redis under the catalog version (see "Caching").

## `GET /api/menu`

```json
{
  "groups": [{ "id": 1, "name": "Компютри и периферия", "categories": [
    { "name": "Лаптопи", "slug": "laptopi", "kind": "listing", "icon": "laptop", "path": "/katalog/laptopi", "product_count": 9 }
  ]}],
  "categories": ["…the same category objects, flat, in menu order…"]
}
```

`icon` is the storefront icon name (`laptop`, `desktop`, …) or null. Archived categories and empty groups are left out. Page categories have `kind: "page"`, their own `path` and `product_count: 0`.

## `GET /api/categories/{slug}`

- Listing category: `{ id, kind: "listing", name, slug, description, meta_title, meta_description, group: {id, name}, image: {url, alt}|null, attributes: [{key, label}] (filterable, display order), product_count }`.
- Page category: `{ "kind": "page", "path": "/izrabotka-na-saitove" }` (the storefront redirects).
- Archived or unknown: `404 {"message": "Категорията не е намерена."}`. An old slug of a live category adds `"redirect": {"slug": "new-slug"}`.

## `GET /api/products`

| Param | Meaning |
|---|---|
| `q` | Search (even when empty). Wins over `promo` and `category`. Max 100 characters, 8 words. |
| `promo=1` | Products with an active promotion today (Europe/Sofia). |
| `category` | Category slug. Unknown, archived or page-kind: `404 {"message": "Категорията не е намерена."}`. |
| `availability[]` | `in_stock`, `on_request` |
| `price[]` | `lt100`, `100-499`, `500-999`, `gte1000` (on the ex-VAT selling price) |
| `brand[]` | brand slugs |
| `attr[<key>][]` | values of a filterable category attribute; single-category pools only |
| `sort` | `rec` (default: id order, relevance for search), `price_asc`, `price_desc` |
| `page`, `per_page` | default 1 and 24, `per_page` at most 48 |

Exactly one pool applies: search, then promo, then category, then all visible products. OR inside a filter group, AND across
groups. Unknown values are dropped, numbers are clamped, wrong types are `422`.

```json
{
  "data": ["Card"],
  "facets": [{ "key": "attr.screen_in", "label": "Екран", "values": [
    { "value": "15,6\"", "label": "15,6\"", "count": 2, "active": true }
  ]}],
  "meta": { "pool": "category", "category": {"name": "Лаптопи", "slug": "laptopi"}, "query": null, "fuzzy": false,
            "total": 7, "pool_total": 9, "page": 1, "per_page": 24, "last_page": 1, "sort": "rec" }
}
```

Facet groups: `availability`, `price`, `brand` and `attr.<key>` (only for a category pool and filterable attributes).
A value's `count` ignores the group's own selection; values missing from the unfiltered pool are not returned, values that
other filters reduce to 0 stay with `count: 0`. Groups without values are omitted.

Search: every word must be a substring of name, brand, category, spec lines, SKU or attribute values (case and accents
ignored; no Latin/Cyrillic transliteration). With `sort=rec`: exact SKU first, then relevance, then id. With no hit at all,
a typo-tolerant retry sets `meta.fuzzy: true`.

### Card

```json
{ "id": 9, "sku": "AX-1009", "slug": "dell-wd19s-usb-c-dock-130w-ax-1009", "name": "Dell WD19S USB-C Dock 130W",
  "brand": {"name": "Dell", "slug": "dell"}, "category": {"name": "Периферия и аксесоари", "slug": "periferiya-i-aksesoari"},
  "short_spec": "DisplayPort · HDMI · USB-C · RJ-45 · 130 W адаптер", "in_stock": true,
  "price": { "selling": {"ex_vat": 11815, "inc_vat": 14178}, "regular": {"ex_vat": 13900, "inc_vat": 16680}, "promo": true, "badge": "−15%" },
  "has_options": false,
  "image": { "alt": "…", "thumb": "/storage/…-thumb.webp", "card": "…", "full": "…", "width": 256, "height": 256 } }
```

Without a promotion: `regular: null, promo: false, badge: null`. Without images: `image: null`.

## `GET /api/products/{slug}`

The Card plus `description` (plain text, paragraphs split by blank lines), `warranty`, `spec_lines`, `images[]`,
`option_groups[{id, label, choices[{id, label, extra}]}]`, `spec_table[{group, rows[{label, value}]}]`,
`delivery {in_stock, text}` and `related` (0–4 Cards).

Not visible or unknown: `404 {"message": "Продуктът не е наличен."}`; an old slug of a visible product adds `"redirect": {"slug": "…"}`.

## `GET /api/products/recommended?exclude[]=1`

`{ "data": [Card × ≤4] }`: the first four visible in-stock products by id, minus up to 100 numeric `exclude[]` ids.

## `GET /api/packs`

`{ "data": [{ "id", "title", "seats", "image": {"url", "alt"}|null, "items": [], "note", "cta_label" }] }`, visible packs in order.

## Caching

- Key: `catalog:{version}:{route name}:{sha1(params + Sofia date)}`, TTL 10 minutes, stored in the default cache store (Redis).
- The version (`cache:catalog:v`) is bumped after the commit of any write to products, images, options, categories, groups,
  attributes, brands, packs and slug redirects, after category complement changes, after image variants are generated, and
  daily at 00:00 Europe/Sofia (so date-based promotions start and expire on time).
- Cached: `200` answers and `404` answers with a `redirect` hint. Plain 404s and `422`s are not.
- `/api/home` (segment 06) embeds Cards: its cache key must include both this version and the content version.
