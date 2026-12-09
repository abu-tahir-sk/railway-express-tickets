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

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const SEED_DAYS = 7

const fresh = process.argv.includes("--fresh")

const stationSeed = [
  { name: "New Delhi Railway Station", code: "NDLS", city: "New Delhi", division: "Delhi" },
  { name: "Mumbai Central", code: "MMCT", city: "Mumbai", division: "Maharashtra" },
  { name: "Howrah Junction", code: "HWH", city: "Kolkata", division: "West Bengal" },
  { name: "MGR Chennai Central", code: "MAS", city: "Chennai", division: "Tamil Nadu" },
  { name: "KSR Bengaluru City Junction", code: "SBC", city: "Bengaluru", division: "Karnataka" },
  { name: "Jaipur Junction", code: "JP", city: "Jaipur", division: "Rajasthan" },
  { name: "Lucknow Charbagh NR", code: "LKO", city: "Lucknow", division: "Uttar Pradesh" },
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
    name: "Rajdhani Express",
    number: "12952",
    type: "intercity",
    from: "NDLS",
    to: "MMCT",
    departure: [16, 30],
    returnDeparture: [17, 0],
    durationMinutes: 950,
    fares: { ac: 3250, non_ac: 1850, sleeper: 980 },
  },
  {
    name: "Duronto Express",
    number: "12260",
    type: "intercity",
    from: "NDLS",
    to: "HWH",
    departure: [12, 40],
    returnDeparture: [13, 10],
    durationMinutes: 1020,
    fares: { ac: 3450, non_ac: 1950, sleeper: 1050 },
  },
  {
    name: "Shatabdi Express",
    number: "12002",
    type: "express",
    from: "NDLS",
    to: "LKO",
    departure: [6, 10],
    returnDeparture: [15, 35],
    durationMinutes: 390,
    fares: { ac: 1650, non_ac: 920, sleeper: 650 },
  },
  {
    name: "Vande Bharat Express",
    number: "20608",
    type: "intercity",
    from: "MAS",
    to: "SBC",
    departure: [5, 50],
    returnDeparture: [14, 20],
    durationMinutes: 270,
    fares: { ac: 1850, non_ac: 1100, sleeper: 0 },
  },
  {
    name: "Pink City Express",
    number: "12955",
    type: "intercity",
    from: "MMCT",
    to: "JP",
    departure: [18, 45],
    returnDeparture: [20, 0],
    durationMinutes: 1020,
    fares: { ac: 2450, non_ac: 1380, sleeper: 820 },
  },
  {
    name: "Gatimaan Express",
    number: "12049",
    type: "express",
    from: "NDLS",
    to: "JP",
    departure: [8, 10],
    returnDeparture: [17, 50],
    durationMinutes: 260,
    fares: { ac: 1550, non_ac: 850, sleeper: 600 },
  },
  {
    name: "Humsafar Express",
    number: "12670",
    type: "mail",
    from: "MAS",
    to: "HWH",
    departure: [16, 15],
    returnDeparture: [19, 5],
    durationMinutes: 1560,
    fares: { ac: 2950, non_ac: 1650, sleeper: 920 },
  },
]

/** Builds a UTC Date from an IST wall clock time `dayOffset` days from today. */
function istDate(dayOffset: number, hour: number, minute: number): Date {
  const istNow = new Date(Date.now() + IST_OFFSET_MS)
  return new Date(
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate() + dayOffset,
      hour,
      minute,
    ) - IST_OFFSET_MS,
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
      phone: "9876543210",
      role: "passenger",
      isActive: true,
    })
  }

  const demoOperator = await User.findOne({ email: "operator@railway.test" })

  if (!demoOperator) {
    await User.create({
      name: "Demo Operator",
      email: "operator@railway.test",
      password: "Operator@123",
      role: "operator",
      isActive: true,
    })
  }

  // Trains created before ownership existed belong to the seeded admin.
  await Train.updateMany(
    { $or: [{ createdBy: { $exists: false } }, { createdBy: null }] },
    { $set: { createdBy: admin._id } },
  )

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
          operator: "Indian Railways",
          coaches: coaches(2, 2, 1),
          isActive: true,
          createdBy: admin._id,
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
        const departureAt = istDate(day, direction.time[0], direction.time[1])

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
  console.log("  Operator : operator@railway.test / Operator@123")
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
