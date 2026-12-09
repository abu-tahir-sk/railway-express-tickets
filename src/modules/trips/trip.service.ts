import { Types, type PipelineStage } from "mongoose"

import { Booking } from "../../models/booking.model.js"
import { Station } from "../../models/station.model.js"
import { SEAT_CLASSES, Train } from "../../models/train.model.js"
import { Trip, type SeatStatus, type TripDocument } from "../../models/trip.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { dayRange } from "../../utils/date.js"
import { buildTripSeats, countAvailableSeats } from "../../utils/seat.js"
import type { CreateTripInput, ListTripsInput, UpdateTripInput } from "./trip.schema.js"

async function resolveStationId(value: string): Promise<Types.ObjectId> {
  if (/^[0-9a-fA-F]{24}$/.test(value)) {
    return new Types.ObjectId(value)
  }

  const station = await Station.findOne({ code: value.toUpperCase() }).select("_id")

  if (!station) {
    throw new AppError(404, `Station not found: ${value}`)
  }

  return station._id
}

export async function listTrips(
  input: ListTripsInput,
): Promise<{ items: Record<string, unknown>[]; meta: PaginationMeta }> {
  const match: Record<string, unknown> = { isActive: true, status: { $ne: "cancelled" } }

  if (input.from) {
    match.from = await resolveStationId(input.from)
  }

  if (input.to) {
    match.to = await resolveStationId(input.to)
  }

  if (input.date) {
    const { start, end } = dayRange(input.date)
    match.departureAt = { $gte: start, $lt: end }
  } else {
    match.departureAt = { $gte: new Date() }
  }

  if (input.class) {
    match.seats = { $elemMatch: { class: input.class, status: "available" } }
  }

  const skip = (input.page - 1) * input.limit

  const pipeline: PipelineStage[] = [
    { $match: match },
    {
      $addFields: {
        totalSeats: { $size: "$seats" },
        availableSeats: {
          $size: {
            $filter: {
              input: "$seats",
              as: "seat",
              cond: { $eq: ["$$seat.status", "available"] },
            },
          },
        },
      },
    },
    { $project: { seats: 0 } },
    { $sort: { departureAt: 1 } },
    { $skip: skip },
    { $limit: input.limit },
    { $lookup: { from: "trains", localField: "train", foreignField: "_id", as: "train" } },
    { $unwind: "$train" },
    { $lookup: { from: "stations", localField: "from", foreignField: "_id", as: "from" } },
    { $unwind: "$from" },
    { $lookup: { from: "stations", localField: "to", foreignField: "_id", as: "to" } },
    { $unwind: "$to" },
  ]

  const [items, total] = await Promise.all([Trip.aggregate(pipeline), Trip.countDocuments(match)])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function getTripById(id: string) {
  const trip = await Trip.findById(id)
    .populate("train", "name number type operator coaches")
    .populate("from", "name code city division")
    .populate("to", "name code city division")

  if (!trip) {
    throw new AppError(404, "Trip not found")
  }

  const plain = trip.toObject()
  const seats = plain.seats.map((seat) => {
    const { lockedUntil: _lockedUntil, booking: _booking, ...publicSeat } = seat
    return publicSeat
  })

  return { ...plain, seats, availableSeats: countAvailableSeats(trip.seats) }
}

export async function createTrip(input: CreateTripInput): Promise<TripDocument> {
  const [train, from, to] = await Promise.all([
    Train.findById(input.trainId),
    Station.findById(input.from),
    Station.findById(input.to),
  ])

  if (!train || !train.isActive) {
    throw new AppError(404, "Train not found or inactive")
  }
  if (!from || !from.isActive) {
    throw new AppError(404, "Origin station not found or inactive")
  }
  if (!to || !to.isActive) {
    throw new AppError(404, "Destination station not found or inactive")
  }

  const seats = buildTripSeats(train.coaches, input.fares)

  return Trip.create({
    train: train._id,
    from: from._id,
    to: to._id,
    departureAt: input.departureAt,
    arrivalAt: input.arrivalAt,
    fares: input.fares,
    seats,
    status: input.status ?? "scheduled",
    isActive: input.isActive ?? true,
  })
}

export async function updateTrip(id: string, input: UpdateTripInput): Promise<TripDocument> {
  const trip = await Trip.findById(id)

  if (!trip) {
    throw new AppError(404, "Trip not found")
  }

  if (input.departureAt) trip.departureAt = input.departureAt
  if (input.arrivalAt) trip.arrivalAt = input.arrivalAt
  if (input.status) trip.status = input.status
  if (typeof input.isActive === "boolean") trip.isActive = input.isActive
  if (input.fares) trip.fares = { ...trip.fares, ...input.fares }

  await trip.save()

  if (input.fares) {
    for (const seatClass of SEAT_CLASSES) {
      const fare = input.fares[seatClass]
      if (fare === undefined) continue

      await Trip.updateOne(
        { _id: trip._id },
        { $set: { "seats.$[seat].fare": fare } },
        { arrayFilters: [{ "seat.class": seatClass }] },
      )
    }

    const refreshed = await Trip.findById(id)
    return refreshed ?? trip
  }

  return trip
}

export async function cancelTrip(id: string): Promise<void> {
  const trip = await Trip.findById(id)

  if (!trip) {
    throw new AppError(404, "Trip not found")
  }

  trip.status = "cancelled"
  trip.isActive = false
  await trip.save()

  await Booking.updateMany(
    { trip: trip._id, status: "pending" },
    {
      $set: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancellationReason: "Trip cancelled by operator",
      },
    },
  )

  await releaseSeats(
    trip._id,
    trip.seats.map((seat) => seat.seatNumber),
    ["locked"],
  )
}

/**
 * Releases seats back to "available". Used when a lock expires, a pending
 * booking is cancelled, or a confirmed booking is refunded.
 */
export async function releaseSeats(
  tripId: Types.ObjectId | string,
  seatNumbers: string[],
  statuses: SeatStatus[] = ["locked"],
): Promise<void> {
  if (seatNumbers.length === 0) return

  await Trip.updateOne(
    { _id: tripId },
    {
      $set: { "seats.$[seat].status": "available" },
      $unset: { "seats.$[seat].lockedUntil": "", "seats.$[seat].booking": "" },
    },
    {
      arrayFilters: [
        {
          "seat.seatNumber": { $in: seatNumbers },
          "seat.status": { $in: statuses },
        },
      ],
    },
  )
}
