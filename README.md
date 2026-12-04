# Railway Express Tickets — API

Train ticket booking REST API for Bangladesh Railway style journeys, built with **Node.js + Express + MongoDB (Mongoose) + TypeScript**.

## Features

- JWT authentication with `admin` and `passenger` roles
- Station, train and trip management (admin)
- Trip search by route, date and seat class
- Per-trip seat map with `available` / `locked` / `booked` states
- Safe booking flow: seats are **atomically locked** for 10 minutes while payment is pending
- Mock payment endpoint (bKash / Nagad / card / cash / mock) — no real gateway
- Cancellation with automatic seat release and refund timestamp
- Background sweeper that releases expired seat locks
- Dashboard stats for admins
- Zod validation, central error handling, rate limiting, Helmet, CORS, compression

## Requirements

- Node.js 20+
- MongoDB 6+ running locally, or a MongoDB Atlas connection string

No MongoDB installed? Run `npm run db` — it starts a persistent local MongoDB on
port 27017 (data in `.mongo-data/`) using `mongodb-memory-server`, no admin rights
or service installation needed. Keep that terminal open.

## Getting started

```bash
cd railway-express-tickets
npm install
cp .env.example .env     # then edit JWT_SECRET etc. (a .env is already included for local dev)

# Only if you do not have MongoDB running as a service:
npm run db               # terminal 1

npm run seed             # terminal 2
npm run dev
```

The API starts on `http://localhost:5000`. Health check: `GET /health`.

> MongoDB service not running? Start it with `net start MongoDB` (admin shell) or run
> `mongod --dbpath <data-folder>` manually, or point `MONGODB_URI` at Atlas.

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

## Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@railway.test` | `Admin@12345` |
| Passenger | `passenger@railway.test` | `Passenger@123` |

Seeded catalog: 7 stations, 7 intercity trains, and trips for the next 7 days in both directions.

## API overview

Base URL: `/api/v1`

### Auth

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a passenger account |
| POST | `/auth/login` | Public | Get a JWT |
| GET | `/auth/me` | Auth | Current user profile |

Send the token as `Authorization: Bearer <token>`.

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
| POST | `/trains` | Admin | Create train |
| PATCH | `/trains/:id` | Admin | Update train |
| DELETE | `/trains/:id` | Admin | Deactivate train |

### Trips

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/trips?from=DAKA&to=CTG&date=2026-12-05&class=ac` | Public | Search trips (`from`/`to` accept station id or code) |
| GET | `/trips/:id` | Public | Trip details with full seat map |
| POST | `/trips` | Admin | Schedule a trip (seats are generated from the train) |
| PATCH | `/trips/:id` | Admin | Update times, fares, status |
| DELETE | `/trips/:id` | Admin | Cancel trip (releases locks, cancels pending bookings) |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/bookings` | Auth | Create a pending booking and lock seats |
| GET | `/bookings/my?status=&page=&limit=` | Auth | My bookings |
| GET | `/bookings/pnr/:pnr` | Auth | Look up a booking by PNR |
| GET | `/bookings/:id` | Auth | Booking details (owner or admin) |
| POST | `/bookings/:id/pay` | Auth | Mock payment → confirms booking |
| POST | `/bookings/:id/cancel` | Auth | Cancel + release seats |
| GET | `/bookings?status=&pnr=&page=&limit=` | Admin | All bookings |

### Admin

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/stats` | Admin | Users, catalog, bookings, revenue, recent bookings |
| GET | `/admin/users?role=&page=&limit=` | Admin | List users |

## Booking flow

1. `GET /trips?from=DAKA&to=CTG&date=YYYY-MM-DD` → pick a trip.
2. `GET /trips/:id` → pick seat numbers, e.g. `A1-01`, `B2-14`.
3. `POST /bookings` with seats + passengers → seats become `locked` for `SEAT_LOCK_MINUTES` (default 10) and a PNR is issued.
4. `POST /bookings/:id/pay` → seats become `booked`, booking becomes `confirmed`.
5. Optional: `POST /bookings/:id/cancel` → seats return to `available`, refund timestamp is stored.

If payment never arrives, the sweeper releases the seats and marks the booking `expired`.

### Example requests

```bash
# Login
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"passenger@railway.test","password":"Passenger@123"}'

# Search trips (Dhaka → Chattogram tomorrow)
curl "http://localhost:5000/api/v1/trips?from=DAKA&to=CTG&date=2026-12-05"

# Create a booking
curl -X POST http://localhost:5000/api/v1/bookings \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{
    "tripId": "<tripId>",
    "seatNumbers": ["A1-01", "A1-02"],
    "passengers": [
      {"name": "Rahim Uddin", "age": 32, "gender": "male"},
      {"name": "Karim Uddin", "age": 28, "gender": "male"}
    ],
    "contactPhone": "01712345678"
  }'

# Pay (mock)
curl -X POST http://localhost:5000/api/v1/bookings/<bookingId>/pay \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"method":"bkash"}'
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
src/
  app.ts                 Express app (middleware + routes)
  server.ts              Boot: DB connect, HTTP server, graceful shutdown
  config/                env validation, Mongo connection
  middlewares/           auth, validation, error handling, 404
  models/                User, Station, Train, Trip, Booking
  modules/
    auth/                register, login, me
    stations/            station CRUD
    trains/              train CRUD
    trips/               trip search, schedule, seat release helpers
    bookings/            booking, payment, cancellation, PNR lookup
    admin/               dashboard stats, user list
  jobs/                  expired seat-lock sweeper
  utils/                 errors, JWT, PNR, dates, seat generation
  seed/                  catalog + demo accounts
```

## Notes

- Payments are **mocked**; no gateway integration. Swap `payBooking` for a real provider when needed.
- Seat locking uses atomic `findOneAndUpdate`-style array filters, so two passengers cannot grab the same seat.
- Fares are stored per trip and copied onto each seat, so changing trip fares also updates unsold seats.
- Trips are stored in UTC; the `date` filter is interpreted as a Bangladesh (UTC+6) calendar day.
