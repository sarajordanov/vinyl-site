# API reference

Base URL (local): `http://localhost:4000`

## Health

`GET /api/health` returns `{ "status": "ok", "time": "..." }`.

## Albums

### List albums

`GET /api/albums`

Optional query parameters:

| Parameter | Example | Meaning |
| --- | --- | --- |
| `q` | `weeknd` | Search in title and artist |
| `genre` | `Hip-Hop` | Only this genre |
| `artist` | `Drake` | Only this artist |
| `minPrice` | `20` | Price from this amount, in dollars |
| `maxPrice` | `25` | Price up to this amount, in dollars |
| `sort` | `price_desc` | One of `price_asc`, `price_desc`, `title`, `newest` |
| `page` | `2` | Return one page of results. The total count is in the `X-Total-Count` header. Without it, all albums are returned. |
| `limit` | `12` | Albums per page (default 12, maximum 50). Only used with `page`. |

Parameters can be combined. Invalid `maxPrice` returns `400`.

### Get one album

`GET /api/albums/:slug` returns the album with its `tracks`, its `images` (`back` and `vinyl`, when available) and up to three `related` albums. Unknown slug returns `404`.

## Orders

### Create an order

`POST /api/orders`

```json
{
  "email": "buyer@example.com",
  "fullName": "Sara Jordanov",
  "addressLine": "1 Main Street",
  "city": "Koper",
  "postalCode": "6000",
  "country": "Slovenia",
  "items": [{ "albumId": 1, "quantity": 2 }]
}
```

The server ignores any price sent by the browser. It reads prices from the database, checks the stock inside a transaction and saves the order as `pending`.

- `201` returns `{ "orderId": "<uuid>", "totalCents": 7600 }`
- `400` returns `{ "error": "...", "fields": { "email": "..." } }` for invalid details
- `409` means an album does not have enough stock
- `429` means too many orders from one address (10 per 15 minutes)

### Get an order

`GET /api/orders/:orderId` returns the status, total, items and a masked email. The order id is a random UUID, so only the buyer knows it. Unknown or malformed ids return `404`.

`POST /api/orders` also starts a Stripe payment and returns `clientSecret`, which the browser gives to Stripe's Payment Element. `503` means payments are not configured, and `502` means Stripe could not be reached.

### Cancel an order

`POST /api/orders/:orderId/cancel` cancels a `pending` order and returns its stock. A paid or already cancelled order returns `409`.

### Order status

An order becomes `paid` only when Stripe confirms the payment to the server. `GET /api/orders/:orderId` checks with Stripe while the order is pending.


## Accounts

Sessions use a signed token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). Passwords are stored as bcrypt hashes.

| Endpoint | Description |
| --- | --- |
| `POST /api/auth/register` | `{ email, name, password }`. Creates the account and logs in. `409` if the email exists. |
| `POST /api/auth/login` | `{ email, password }`. Wrong email and wrong password return the same `401`. |
| `POST /api/auth/logout` | Clears the cookie. |
| `GET /api/auth/me` | Returns `{ "user": { ... } }`, or `{ "user": null }` for guests. |
| `GET /api/orders/mine` | The logged-in customer's orders. `401` without a login. |

Orders created while logged in are linked to the account. Login and register are limited to 20 attempts per 15 minutes per address.

## Account settings

| Endpoint | Description |
| --- | --- |
| `PATCH /api/account` | Save `name`, `phone`, `addressLine`, `city`, `postalCode`, `country`. Login required. |
| `PUT /api/account/password` | `{ currentPassword, newPassword }`. The new password must pass the strength rules. |

`/api/auth/*` answers now include the profile fields (`phone`, `address_line`, `city`, `postal_code`, `country`).

## Favorites

Guests keep favorites in the browser (session storage). Logged-in customers keep them in the database.

| Endpoint | Description |
| --- | --- |
| `GET /api/favorites` | Saved album ids, newest first. Login required. |
| `PUT /api/favorites/:albumId` | Save one album. |
| `DELETE /api/favorites/:albumId` | Remove one album. |
| `POST /api/favorites/merge` | `{ albumIds: [...] }`. Adds a guest's list to the account. |
| `GET /api/favorites/albums?ids=1,2,3` | Public. Album details for a list of ids. |

## Admin

Every `/api/admin` route needs a login and the `admin` role. The role is read from the database on each request (`401` without a login, `403` for customers).

| Endpoint | Description |
| --- | --- |
| `GET /api/admin/stats` | Revenue, order counts by status, number of albums and customers, low-stock list. |
| `GET /api/admin/albums` | Every album. |
| `GET /api/admin/albums/:id` | One album with its `tracks` (a list of titles). |
| `POST /api/admin/albums` | Create. `price` is in dollars. The slug comes from artist and title. `409` if it exists. |
| `PUT /api/admin/albums/:id` | Update, and replace the tracks. The slug never changes. |
| `PATCH /api/admin/albums/:id/stock` | `{ stock }`. |
| `DELETE /api/admin/albums/:id` | `409` if the album is part of an order. |
| `GET /api/admin/orders?status=paid` | The newest 200 orders with customer, address and items. |
| `PATCH /api/admin/orders/:id/status` | `{ status: "shipped" }` (from paid) or `{ status: "cancelled" }` (from pending, returns the stock). Paid is set only by Stripe. |