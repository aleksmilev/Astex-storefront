# Baskets: cart, quote list and favorites (segment 07)

Three baskets per owner (`cart`, `quote`, `favorites`), created on the first write. They hold no prices:
every read is priced live by `App\Services\Baskets\BasketPricer`.

## Owner

`BasketOwner::fromRequest($request)` returns the owner of the request. It is cached in the request attributes.

- A logged-in customer (guard `customer`, from segment 13; ignored while the guard does not exist) owns customer baskets (`baskets.customer_id`).
- Anyone else is a guest, identified by the cookie `astex_guest`: a UUID, encrypted, httpOnly, `SameSite=Lax`, `Secure` when `session.secure`, path `/`, 180 days.
- A read never creates a token and never sets the cookie. The first write creates the token. Every successful write sends the cookie again, so its lifetime restarts.
- `BasketOwnerCookie` (API middleware group) sends the cookie. `EncryptCookies` is in the API group so the cookie works for stateful and stateless requests.
- `BasketOwner::forgetGuestCookie()` queues an expired cookie.

## Endpoints

Reads and writes live under `/api`. Writes are rate limited by `throttle:baskets` (60/min/IP, 429 "Твърде много заявки. Опитайте отново след малко.").

| Method | Path | Notes |
|---|---|---|
| GET | `/baskets` | `{cart, quote, favorites}`. `Cache-Control: private, no-store`. |
| POST | `/cart/items` | `{product_id, choice_ids?, qty?}` → 201 |
| PATCH / DELETE | `/cart/items/{item}` | `{qty}` / none |
| POST | `/quote/items` | `{product_id \| pack_id, choice_ids?, qty?}` → 201 |
| PATCH / DELETE | `/quote/items/{item}` | |
| POST / DELETE | `/favorites/{product}` | idempotent |

Every write returns the full `GET /baskets` payload. An item id that is not in the owner's basket of that kind is a 404.

Rules the server enforces (422 `{message, errors}`): visible products only; the cart refuses on-request products and packs; options must belong to the product, one per group, missing groups default to the first choice; quantity 1–999; at most 100 lines per cart or quote.

## Line identity and pricing

Identity = (item type, product or pack, `config_key`). `config_key` is the sorted chosen choice ids joined by `-`, `''` without options. Adding an identical line adds to its quantity (cap 999).

`unit_base = selling price today + Σ extras`, `tier_factor_bp = 10000 − tier discount`, `unit = round(unit_base × factor)`, `line = unit × qty`. Totals count only available lines. VAT is rounded once on the subtotal. Shipping is not part of basket totals.

`BasketPricer` is the only place with this math. Segments 12 (quote snapshot) and 14 (order snapshot) call it.

## Merge on login (segment 13)

Call, in this order, in the login action:

1. `Auth::guard('customer')->login($customer, remember: true)` and `$request->session()->regenerate()`
2. if the request has a guest token: `app(BasketMergeService::class)->merge($owner->guestToken, $customer->id)`
3. `BasketOwner::fromRequest($request)->forgetGuestCookie()`
4. respond (return the baskets payload, so the client does not need another request)

Rules: lines with the same identity add their quantities (cap 999); other lines move over, unless the customer's basket already has 100 lines (then the overflow is dropped and logged with `Log::info`); favorites are a union. Guest baskets are deleted. `MergeResult` holds `moved`, `merged` and `dropped`. Call `forgetGuestCookie()` on logout too.

Segment 13 also adds the foreign key `baskets.customer_id → customers ON DELETE CASCADE`.

## Housekeeping

`php artisan baskets:prune` deletes guest baskets idle for more than `shop.basket_prune_days` (90). It runs daily at 03:30 Europe/Sofia. Customer baskets are never pruned.
