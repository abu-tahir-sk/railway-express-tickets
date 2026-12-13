# Railway Express Tickets â€” API & Web Apps

Train ticket booking platform for Indian Railways style journeys: an **Express + MongoDB** REST API with a **passenger site** and an **admin console** built with Next.js.

## Features

- Passenger site: trip search, live seat map, booking, demo payment, PNR lookup, cancellation
- Admin console: role-aware dashboard, train/trip management, booking oversight, user & role management
- Better Auth (email + password) sessions with `passenger`, `operator`, and `admin` roles
- Station, train and trip management (stations: admin; trains/trips: admin + operator)
- Train ownership: the API records who created each train, and operators can only list, view, edit or deactivate their own trains (admins manage all trains)
- Trip search by route, date and seat class
- Per-trip seat map with `available` / `locked` / `booked` states
- Safe booking flow: seats are **atomically locked** for 10 minutes while payment is pending
- **SSLCommerz hosted checkout** (cards, mobile banking, net banking, wallets) with server-side validation and IPN handling
- Demo payment endpoint (UPI / card / net banking / wallet / pay at station) for offline testing â€” no real gateway
- Cancellation with automatic seat release and refund timestamp
- Background sweeper that releases expired seat locks
- Dashboard stats for staff (admin + operator)
- Zod validation, central error handling, rate limiting, Helmet, CORS, compression

## Requirements

- Node.js 20+
- MongoDB 6+ running locally, or a MongoDB Atlas connection string

No MongoDB installed? Run `npm run db` â€” it starts a persistent local MongoDB on
port 27017 (data in `.mongo-data/`) using `mongodb-memory-server`, no admin rights
or service installation needed. Keep that terminal open.

## Getting started

```bash
cd railway-express-tickets
npm install
cp .env.example .env     # then edit BETTER_AUTH_SECRET etc. (a .env is already included for local dev)

# Only if you do not have MongoDB running as a service:
npm run db               # terminal 1

npm run seed             # terminal 2
npm run dev
```

The API starts on `http://localhost:5000`. Health check: `GET /health`.

> MongoDB service not running? Start it with `net start MongoDB` (admin shell) or run
> `mongod --dbpath <data-folder>` manually, or point `MONGODB_URI` at Atlas.

## Web apps (passenger + admin)

The repository also ships two Next.js 16 (App Router) front-ends that talk to this API:

| App | Folder | Port | Description |
| --- | --- | --- | --- |
| Passenger site | `client/` | 3000 | Search trips, pick seats, book, pay (demo), manage bookings |
| Admin console | `admin/` | 3001 | Served at http://localhost:3000/admin through the client app's rewrite proxy |

Both are TypeScript + Tailwind CSS 4 and share the Better Auth session cookie issued by the API.

```bash
npm run install:clients   # first time only: install client/ and admin/ deps

npm run dev:client        # http://localhost:3000 (passenger site)
npm run dev:admin         # http://localhost:3001 (shown at http://localhost:3000/admin)
npm run build:clients     # production build for both apps
```

Each app reads `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_AUTH_URL` from its own `.env.local`:

```bash
# client/.env.local
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_AUTH_URL=http://localhost:5000/api/auth
NEXT_PUBLIC_ADMIN_URL=http://localhost:3000/admin

# admin/.env.local
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_AUTH_URL=http://localhost:5000/api/auth
NEXT_PUBLIC_CLIENT_URL=http://localhost:3000
```

The API must allow both origins. The default `CORS_ORIGINS` already includes them:

```bash
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:5173
```

Sign in with the seeded accounts above. Admin and Operator accounts can open the staff
console at **http://localhost:3000/admin** (or directly on port 3001); the admin app rejects
and signs out passenger sessions. Operators only see the pages their role allows
(dashboard, trains, trips, bookings); Users & roles is Admin-only.

Auth is handled by [Better Auth](https://www.better-auth.com), mounted on the API at
`/api/auth`. The browser receives an `HttpOnly` session cookie, so the web apps never
store tokens in `localStorage`. Requests from `client/` and `admin/` must include
credentials, which the shared `api()` helper and the Better Auth clients already do.
Because cookies ignore ports, the session is shared between `localhost:3000`,
`localhost:3001` and the API on `localhost:5000` in local development.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start with hot reload (tsx watch) |
| `npm run db` | Start a local MongoDB on port 27017 (zero-install, persistent in `.mongo-data/`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled build |
| `npm run typecheck` | Type-check without emitting |
| `npm run seed` | Seed catalog + demo accounts (idempotent) |
| `npm run seed:fresh` | Wipe all data and reseed |
| `npm run install:clients` | Install `client/` and `admin/` dependencies |
| `npm run dev:client` | Start the passenger site on port 3000 |
| `npm run dev:admin` | Start the staff console on port 3001 (proxied to http://localhost:3000/admin) |
| `npm run build:clients` | Production build for both web apps |

## Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@railway.test` | `Admin@12345` |
| Operator | `operator@railway.test` | `Operator@123` |
| Passenger | `passenger@railway.test` | `Passenger@123` |

Seeded catalog: 7 stations, 7 Indian trains, and trips for the next 7 days in both directions.
Seeded trains are owned by the admin, so the demo operator starts with an empty fleet and
only sees trains they create.

## API overview

Base URL: `/api/v1`

### Auth

Better Auth serves the login system under `/api/auth` (not `/api/v1`):

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/sign-up/email` | Public | Create an account (`name`, `email`, `password`, optional `phone`) |
| POST | `/api/auth/sign-in/email` | Public | Sign in and receive the session cookie |
| POST | `/api/auth/sign-out` | Auth | Destroy the current session |
| GET | `/api/auth/get-session` | Cookie | Current session and user |

API routes under `/api/v1` accept the session cookie (`credentials: "include"` in the
browser). `GET /api/v1/auth/me` returns the signed-in user. There is no bearer token.

Seed accounts created by the old JWT flow are linked automatically: their bcrypt
hashes are copied into Better Auth credential accounts on server start and during
`npm run seed`.

### Stations

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/stations?search=&page=&limit=` | Public | List active stations |
| GET | `/stations/:id` | Public | Station details |
| POST | `/stations` | Admin | Create station |
| PATCH | `/stations/:id` | Admin | Update station |
| DELETE | `/stations/:id` | Admin | Deactivate station |

### Trains

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/trains?search=&type=&page=&limit=` | Public | List trains |
| GET | `/trains/:id` | Public | Train details + coach layout |
| POST | `/trains` | Admin / Operator | Create train |
| PATCH | `/trains/:id` | Admin / Operator | Update train |
| DELETE | `/trains/:id` | Admin / Operator | Deactivate train |

Each train stores `createdBy` (the staff user who saved it). Conventions:

- Anonymous visitors and passengers get the full active train catalog.
- An authenticated **operator** only sees trains they created, and `GET /trains/:id`,
  `PATCH /trains/:id`, `DELETE /trains/:id` return `403` for anyone else's train.
- An **admin** sees and manages every train. The console shows an "Added by" column and
  disables edit/deactivate for trains the signed-in operator does not own.

### Trips

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/trips?from=NDLS&to=MMCT&date=2026-12-05&class=ac` | Public | Search trips (`from`/`to` accept station id or code) |
| GET | `/trips/:id` | Public | Trip details with full seat map |
| POST | `/trips` | Admin / Operator | Schedule a trip (seats are generated from the train) |
| PATCH | `/trips/:id` | Admin / Operator | Update times, fares, status |
| DELETE | `/trips/:id` | Admin / Operator | Cancel trip (releases locks, cancels pending bookings) |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/bookings` | Auth | Create a pending booking and lock seats |
| GET | `/bookings/my?status=&page=&limit=` | Auth | My bookings |
| GET | `/bookings/pnr/:pnr` | Auth | Look up a booking by PNR |
| GET | `/bookings/:id` | Auth | Booking details (owner or admin) |
| POST | `/bookings/:id/pay` | Auth | Demo payment â†’ confirms booking |
| POST | `/bookings/:id/cancel` | Auth | Cancel + release seats |
| GET | `/bookings?status=&pnr=&page=&limit=` | Admin / Operator | All bookings |

### Payments (SSLCommerz)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/payments/sslcommerz/init` | Auth | Create a hosted checkout session; returns `gatewayPageUrl` |
| POST | `/payments/sslcommerz/success` | Gateway | Browser return after a successful payment (verified server-side) |
| POST | `/payments/sslcommerz/fail` | Gateway | Browser return after a failed payment |
| POST | `/payments/sslcommerz/cancel` | Gateway | Browser return after a cancelled payment |
| POST | `/payments/sslcommerz/ipn` | Gateway | Server-to-server Instant Payment Notification |

`init` takes `{ "bookingId": "<id>" }`. Each checkout attempt gets a fresh
`tran_id` (the PNR plus a timestamp suffix), and every success return or IPN is
re-validated with SSLCommerz (`val_id`), matching the transaction id, amount and
currency before seats are confirmed. Failed/cancelled callbacks only update the
payment record; the seat lock still expires on its own.

Configure the gateway with `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` and
`SSLCOMMERZ_SANDBOX` (see `.env.example`). The defaults are the public sandbox test
store. `API_PUBLIC_URL` must be reachable by SSLCommerz for IPN delivery, so use a
public tunnel when developing locally; the browser return works with localhost.

If the sandbox host is unreachable from your network (it is geo-restricted in some
regions), local development automatically falls back to a clearly-labelled local
checkout simulator so the flow can still be tested end to end. The simulator is
disabled in production and never runs when the real gateway responds.

### Admin

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/stats` | Admin / Operator | Users, catalog, bookings, revenue, recent bookings |
| GET | `/admin/users?role=&page=&limit=` | Admin | List users |
| PATCH | `/admin/users/:id/role` | Admin | Change a user's role (`passenger`, `operator`, `admin`) |

> Role checks mirror the SRS permission matrix: PERM-006 (view all bookings) and PERM-007
> (manage trains) are Admin/Operator. Within train management, operators are scoped to
> trains they created; PERM-009 (manage users and roles) is Admin-only.
> Station management stays Admin-only, and the console hides links a role cannot use.

## Booking flow

1. `GET /trips?from=NDLS&to=MMCT&date=YYYY-MM-DD` â†’ pick a trip.
2. `GET /trips/:id` â†’ pick seat numbers, e.g. `A1-01`, `B2-14`.
3. `POST /bookings` with seats + passengers â†’ seats become `locked` for `SEAT_LOCK_MINUTES` (default 10) and a PNR is issued.
4. `POST /bookings/:id/pay` (demo) **or** `POST /payments/sslcommerz/init` + hosted checkout â†’ seats become `booked`, booking becomes `confirmed`.
5. Optional: `POST /bookings/:id/cancel` â†’ seats return to `available`, refund timestamp is stored.

If payment never arrives, the sweeper releases the seats and marks the booking `expired`.

### Example requests

```bash
# Sign in (saves the session cookie)
curl -c cookies.txt -X POST http://localhost:5000/api/auth/sign-in/email \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3000" \
  -d '{"email":"passenger@railway.test","password":"Passenger@123"}'

# Search trips (New Delhi â†’ Mumbai tomorrow)
curl "http://localhost:5000/api/v1/trips?from=NDLS&to=MMCT&date=2026-12-05"

# Create a booking (send the session cookie)
curl -b cookies.txt -X POST http://localhost:5000/api/v1/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "tripId": "<tripId>",
    "seatNumbers": ["A1-01", "A1-02"],
    "passengers": [
      {"name": "Rahim Uddin", "age": 32, "gender": "male"},
      {"name": "Karim Uddin", "age": 28, "gender": "male"}
    ],
    "contactPhone": "9876543210"
  }'

# Pay (demo)
curl -b cookies.txt -X POST http://localhost:5000/api/v1/bookings/<bookingId>/pay \
  -H "Content-Type: application/json" \
  -d '{"method":"upi"}'
```

## Response format

Success:

```json
{ "success": true, "meta": { "page": 1, "limit": 10, "total": 24, "totalPages": 3 }, "data": {} }
```

Error:

```json
{ "success": false, "message": "Some of the selected seats are no longer available", "details": { "seats": ["A1-01"] } }
```

Validation errors return `422` with a Zod field map; duplicate keys return `409`; invalid ids return `400`.

## Project structure

```
client/                  Passenger Next.js app (port 3000)
admin/                   Admin console Next.js app (port 3001, proxied at /admin)
src/                     Express API
  app.ts                 Express app (middleware + routes)
  server.ts              Boot: DB connect, HTTP server, graceful shutdown
  config/                env validation, Mongo connection
  middlewares/           auth, validation, error handling, 404
  models/                User, Station, Train, Trip, Booking
  lib/
    auth.ts              Better Auth instance (MongoDB adapter, bcrypt passwords)
    legacy-credentials.ts links old bcrypt users to Better Auth accounts
  modules/
    auth/                current user (`/auth/me`)
    stations/            station CRUD
    trains/              train CRUD
    trips/               trip search, schedule, seat release helpers
    bookings/            booking, payment, cancellation, PNR lookup
    payments/            SSLCommerz checkout init, callbacks, re-validation
    admin/               dashboard stats, users & roles
  jobs/                  expired seat-lock sweeper
  utils/                 errors, PNR, dates, seat generation
  seed/                  catalog + demo accounts
```

## Notes

- Real payments run through **SSLCommerz** hosted checkout; the `/bookings/:id/pay` endpoint stays available as a demo mode for local testing.
- Seats are only confirmed after SSLCommerz re-validation (transaction id, amount, currency) via both the browser return and the IPN; duplicate callbacks are idempotent.
- Seat locking uses atomic `findOneAndUpdate`-style array filters, so two passengers cannot grab the same seat.
- Fares are stored per trip and copied onto each seat, so changing trip fares also updates unsold seats.
- Trips are stored in UTC; the `date` filter is interpreted as an India (UTC+5:30 / IST) calendar day.

