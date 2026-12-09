import { connectDB, disconnectDB } from "../config/db.js"
import { env } from "../config/env.js"
import { authMongoClient } from "../lib/auth.js"
import { syncLegacyCredentials } from "../lib/legacy-credentials.js"
import { Booking } from "../models/booking.model.js"
import { Station, type StationDocument } from "../models/station.model.js"
import { Train, type ICoach, type SeatClass, type TrainType } from "../models/train.model.js"
import { Trip } from "../models/trip.model.js"
import { User } from "../models/user.model.js"
import { buildTripSeats } from "../utils/seat.js"

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000
const SEED_DAYS = 7

const fresh = process.argv.includes("--fresh")

const stationSeed = [
  { name: "Kamalapur Railway Station", code: "DAKA", city: "Dhaka", division: "Dhaka" },
  { name: "Chattogram Railway Station", code: "CTG", city: "Chattogram", division: "Chattogram" },
  { name: "Sylhet Railway Station", code: "SYL", city: "Sylhet", division: "Sylhet" },
  { name: "Rajshahi Railway Station", code: "RAJ", city: "Rajshahi", division: "Rajshahi" },
  { name: "Khulna Railway Station", code: "KHL", city: "Khulna", division: "Khulna" },
  { name: "Cox's Bazar Railway Station", code: "CXB", city: "Cox's Bazar", division: "Chattogram" },
  { name: "Mymensingh Railway Station", code: "MYM", city: "Mymensingh", division: "Mymensingh" },
]

function coaches(ac: number, nonAc: number, sleeper: number): ICoach[] {
  return [
    ...Array.from({ length: ac }, (_, index) => ({
      code: `A${index + 1}`,
      class: "ac" as const,
      seats: 30,
    })),
    ...Array.from({ length: nonAc }, (_, index) => ({
      code: `B${index + 1}`,
      class: "non_ac" as const,
      seats: 40,
    })),
    ...Array.from({ length: sleeper }, (_, index) => ({
      code: `S${index + 1}`,
      class: "sleeper" as const,
      seats: 40,
    })),
  ]
}

interface TrainSeed {
  name: string
  number: string
  type: TrainType
  from: string
  to: string
  departure: [number, number]
  returnDeparture: [number, number]
  durationMinutes: number
  fares: Record<SeatClass, number>
}

const trainSeed: TrainSeed[] = [
  {
    name: "Subarna Express",
    number: "701",
    type: "intercity",
    from: "DAKA",
    to: "CTG",
    departure: [7, 0],
    returnDeparture: [16, 30],
    durationMinutes: 330,
    fares: { ac: 1450, non_ac: 750, sleeper: 520 },
  },
  {
    name: "Mohanagar Provati",
    number: "703",
    type: "intercity",
    from: "DAKA",
    to: "CTG",
    departure: [15, 30],
    returnDeparture: [7, 30],
    durationMinutes: 360,
    fares: { ac: 1350, non_ac: 700, sleeper: 480 },
  },
  {
    name: "Parabat Express",
    number: "709",
    type: "intercity",
    from: "DAKA",
    to: "SYL",
    departure: [6, 40],
    returnDeparture: [15, 20],
    durationMinutes: 390,
    fares: { ac: 1250, non_ac: 650, sleeper: 450 },
  },
  {
    name: "Sundarban Express",
    number: "725",
    type: "intercity",
    from: "DAKA",
    to: "KHL",
    departure: [8, 15],
    returnDeparture: [21, 0],
    durationMinutes: 420,
    fares: { ac: 1400, non_ac: 720, sleeper: 500 },
  },
  {
    name: "Silk City Express",
    number: "753",
    type: "intercity",
    from: "DAKA",
    to: "RAJ",
    departure: [14, 40],
    returnDeparture: [23, 10],
    durationMinutes: 360,
    fares: { ac: 1300, non_ac: 680, sleeper: 470 },
  },
  {
    name: "Cox's Bazar Express",
    number: "813",
    type: "intercity",
    from: "DAKA",
    to: "CXB",
    departure: [22, 30],
    returnDeparture: [12, 0],
    durationMinutes: 480,
    fares: { ac: 1750, non_ac: 950, sleeper: 650 },
  },
  {
    name: "Brahmaputra Express",
    number: "733",
    type: "intercity",
    from: "DAKA",
    to: "MYM",
    departure: [19, 15],
    returnDeparture: [6, 30],
    durationMinutes: 180,
    fares: { ac: 800, non_ac: 420, sleeper: 300 },
  },
]

/** Builds a UTC Date from a Dhaka wall clock time `dayOffset` days from today. */
function dhakaDate(dayOffset: number, hour: number, minute: number): Date {
  const dhakaNow = new Date(Date.now() + DHAKA_OFFSET_MS)
  return new Date(
    Date.UTC(
      dhakaNow.getUTCFullYear(),
      dhakaNow.getUTCMonth(),
      dhakaNow.getUTCDate() + dayOffset,
      hour,
      minute,
    ) - DHAKA_OFFSET_MS,
  )
}

async function seed(): Promise<void> {
  await connectDB()

  if (fresh) {
    // eslint-disable-next-line no-console
    console.log("--fresh passed: clearing existing data...")
    await Promise.all([
      Booking.deleteMany({}),
      Trip.deleteMany({}),
      Train.deleteMany({}),
      Station.deleteMany({}),
      User.deleteMany({}),
      authMongoClient.db().collection("sessions").deleteMany({}),
      authMongoClient.db().collection("accounts").deleteMany({}),
    ])
  }

  let admin = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() })

  if (!admin) {
    admin = await User.create({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      password: env.ADMIN_PASSWORD,
      role: "admin",
      isActive: true,
    })
  }

  const demoPassenger = await User.findOne({ email: "passenger@railway.test" })

  if (!demoPassenger) {
    await User.create({
      name: "Demo Passenger",
      email: "passenger@railway.test",
      password: "Passenger@123",
      phone: "01712345678",
      role: "passenger",
      isActive: true,
    })
  }

  const stations = new Map<string, StationDocument>()

  for (const station of stationSeed) {
    const doc = await Station.findOneAndUpdate(
      { code: station.code },
      { $setOnInsert: { ...station, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )

    if (!doc) {
      throw new Error(`Could not seed station ${station.code}`)
    }

    stations.set(station.code, doc)
  }

  let tripCount = 0

  for (const seedTrain of trainSeed) {
    const train = await Train.findOneAndUpdate(
      { number: seedTrain.number },
      {
        $setOnInsert: {
          name: seedTrain.name,
          number: seedTrain.number,
          type: seedTrain.type,
          operator: "Bangladesh Railway",
          coaches: coaches(2, 2, 1),
          isActive: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )

    const from = stations.get(seedTrain.from)
    const to = stations.get(seedTrain.to)

    if (!from || !to) {
      throw new Error(`Missing station for train ${seedTrain.name}`)
    }

    const directions = [
      { origin: from._id, destination: to._id, time: seedTrain.departure },
      { origin: to._id, destination: from._id, time: seedTrain.returnDeparture },
    ]

    for (let day = 0; day < SEED_DAYS; day += 1) {
      for (const direction of directions) {
        const departureAt = dhakaDate(day, direction.time[0], direction.time[1])

        if (departureAt.getTime() <= Date.now()) continue

        const exists = await Trip.exists({ train: train._id, departureAt })
        if (exists) continue

        const arrivalAt = new Date(departureAt.getTime() + seedTrain.durationMinutes * 60_000)

        await Trip.create({
          train: train._id,
          from: direction.origin,
          to: direction.destination,
          departureAt,
          arrivalAt,
          fares: seedTrain.fares,
          seats: buildTripSeats(train.coaches, seedTrain.fares),
          status: "scheduled",
          isActive: true,
        })

        tripCount += 1
      }
    }
  }

  const linkedAccounts = await syncLegacyCredentials()

  // eslint-disable-next-line no-console
  console.log("Seed complete")
  // eslint-disable-next-line no-console
  console.log(`  Stations : ${stationSeed.length}`)
  // eslint-disable-next-line no-console
  console.log(`  Trains   : ${trainSeed.length}`)
  // eslint-disable-next-line no-console
  console.log(`  Trips    : ${tripCount} new (next ${SEED_DAYS} days)`)
  // eslint-disable-next-line no-console
  console.log(`  Admin    : ${admin?.email} / ${env.ADMIN_PASSWORD}`)
  // eslint-disable-next-line no-console
  console.log("  Passenger: passenger@railway.test / Passenger@123")
  // eslint-disable-next-line no-console
  console.log(`  Better Auth accounts linked: ${linkedAccounts}`)

  await Promise.allSettled([disconnectDB(), authMongoClient.close()])
}

seed().catch(async (error) => {
  // eslint-disable-next-line no-console
  console.error("Seed failed:", error)
  await Promise.allSettled([disconnectDB(), authMongoClient.close()])
  process.exit(1)
})
