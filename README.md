# VINYL.

A full-stack vinyl record store, built from my own UI/UX design.

**Live demo:** https://vinyl-f3pm.onrender.com

> **About the demo**
> - This is a portfolio project. Nothing is shipped, and payments run in Stripe's **test mode**, so no real money moves.
> - To try the checkout, pay with the test card `4242 4242 4242 4242`, any future expiry date, any 3-digit security code and any postal code.
> - It runs on a free host that goes to sleep when nobody visits. The first load can take about a minute.
> - Please don't enter private information. Accounts, orders and messages are saved in a real database.

I designed and built a full-stack vinyl record e-commerce application using React, Node.js, Express and PostgreSQL. It has product management, search and filtering, a shopping cart, secure checkout with Stripe, user authentication and an admin dashboard.

## Screenshots

| Home | Store |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Store with filters](docs/screenshots/store.png) |

| Album page | Checkout |
| --- | --- |
| ![Album page](docs/screenshots/album.png) | ![Checkout](docs/screenshots/checkout.png) |

| Admin dashboard | On a phone |
| --- | --- |
| ![Admin dashboard](docs/screenshots/admin.png) | ![Mobile view](docs/screenshots/mobile.png) |

## Features

**Shopping**
- Home page with a featured edition, best sellers and sections that come from the database
- Store with search, genre and artist filters, a two-handle price slider, sorting and pagination (all kept in the web address, so a link keeps its filters)
- Album page with a gallery (front, back and the vinyl), specifications, tracklist and related albums
- Cart drawer that survives a reload
- Favorites for guests (kept for the session) and for customers (saved in the database, and merged when a guest logs in)
- Guest checkout or checkout with an account, with the saved address filled in

**Accounts**
- Register, log in and log out, with a password-strength checklist
- Settings for personal details, delivery address and password change
- Order history

**Payments**
- Card payments with Stripe's Payment Element, so card numbers never reach my server
- The server sets the prices and checks the stock inside a database transaction
- An order becomes `paid` only after the server asks Stripe directly

**Admin dashboard**
- Overview with revenue, orders to ship and low-stock albums
- Create, edit and delete albums with their tracklists, and change stock
- Order management: mark as shipped, or cancel orders that are waiting for payment (the stock goes back)
- Inbox for the messages from the contact form
- Access is checked on the server for every request, using the role stored in the database

**Quality**
- Responsive layout for phones, tablets and computers
- Keyboard navigation, visible focus, labels for screen readers and support for reduced motion
- Automated API tests

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React, JavaScript, HTML, CSS, React Router, Vite |
| Backend | Node.js, Express |
| Database | PostgreSQL (hosted on Neon), `pg` with plain SQL and numbered migrations |
| Auth | bcrypt password hashes, signed tokens in `HttpOnly` cookies |
| Payments | Stripe (test mode) |
| Testing | Node's built-in test runner and Supertest |
| Hosting | Render (one service for the API and the React build) |
| Tools | Git, GitHub, npm, VS Code |

## Security notes

- Passwords are stored as bcrypt hashes, and login errors never say whether an email exists
- The session cookie is `HttpOnly`, `SameSite=Lax` and `Secure` in production
- All SQL uses placeholders, never text glued into queries
- Every input is validated on the server, and request sizes are limited
- Rate limits on login, register, orders and contact messages
- Security headers with a content security policy (Helmet)
- A hidden field catches simple spam bots in the contact form
- Admins cannot mark an order as paid by hand, and albums that appear in orders cannot be deleted

## Project structure

```
vinyl-site/
  client/        React app (Vite)
  server/
    db/          numbered SQL migrations
    src/         Express app, routes, helpers and scripts
    tests/       API tests
  docs/          API reference
  package.json   build and start commands for hosting
```

## Run it locally

**You need:** Node.js 20 or newer, a PostgreSQL database (a free one on [Neon](https://neon.com) works well) and a free [Stripe](https://stripe.com) account in test mode.

**1. Install**

```bash
git clone https://github.com/sarajordanov/vinyl-site.git
cd vinyl-site
cd server && npm install
cd ../client && npm install
```

**2. Add your settings**

Copy `server/.env.example` to `server/.env` and fill it in:

| Name | What it is |
| --- | --- |
| `PORT` | Server port, for example `4000` |
| `DATABASE_URL` | Your PostgreSQL connection string |
| `JWT_SECRET` | A long random string, made with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `STRIPE_SECRET_KEY` | Your Stripe test secret key (`sk_test_...`) |
| `MB_CONTACT` | Your email, only used by the optional album-details script |

Copy `client/.env.example` to `client/.env`:

| Name | What it is |
| --- | --- |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Your Stripe test publishable key (`pk_test_...`) |

**3. Create the tables and add sample albums**

```bash
cd server
npm run db:migrate
npm run db:seed
```

Optional: fetch cover images and album details from public sources.

```bash
npm run db:covers
npm run db:details
```

**4. Start the app** in two terminals:

```bash
# terminal 1
cd server
npm run dev

# terminal 2
cd client
npm run dev
```

Open http://localhost:5173.

**5. Make yourself an admin.** Create an account on the site, then run this in your database, with your own email:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

An **Admin** link now appears in the account menu.

## Tests

```bash
cd server
npm test
```

The tests run against the database in `DATABASE_URL` and clean up after themselves. For safety, use a separate database or branch for testing.

## API

The endpoints are documented in [docs/api.md](docs/api.md).

## Deployment

The app runs on Render as a single web service. Express serves both the API and the built React site, so the whole shop has one address and cookies work without extra setup.

- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Environment:** `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `STRIPE_SECRET_KEY` and `VITE_STRIPE_PUBLISHABLE_KEY` (this one must be set before the build)

## Design

The project started from my own UI/UX design for a record store, which I later restyled with a new palette and new components while building it.
Original design: https://www.behance.net/gallery/163689989/VINYL-UI-Design

## Roadmap

- [ ] Stripe webhook, so a payment is recorded even if the customer closes the tab
- [ ] Apple Pay and other wallets
- [ ] Email verification, password reset and order confirmation emails
- [ ] Refunds from the admin dashboard
- [ ] Music previews and recommendations

## Credits

Album artwork is © its respective owners and is used for demonstration purposes only. Artwork is fetched through the iTunes Search API.

Release data (tracklists, labels, years) is from [MusicBrainz](https://musicbrainz.org), and extra images are from the [Cover Art Archive](https://coverartarchive.org).

## Author

Built by [sarajordanov](https://github.com/sarajordanov).
