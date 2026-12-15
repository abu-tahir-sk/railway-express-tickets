import { env } from "../../config/env.js"
import { Booking, type BookingDocument, type IPayment } from "../../models/booking.model.js"
import { Trip } from "../../models/trip.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { generatePNR } from "../../utils/pnr.js"
import { releaseSeats } from "../trips/trip.service.js"
import type { CreateBookingInput, ListBookingsInput, PayBookingInput } from "./booking.schema.js"

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: number }).code === 11000
}

function tripPopulate() {
  return {
    path: "trip",
    populate: [
      { path: "train", select: "name number type" },
      { path: "from", select: "name code city" },
      { path: "to", select: "name code city" },
    ],
  }
}

async function expireBooking(booking: BookingDocument): Promise<void> {
  if (booking.status !== "pending") return

  booking.status = "expired"
  booking.cancellationReason = booking.cancellationReason ?? "Payment window expired"
  if (booking.payment?.status === "initiated") {
    booking.payment.status = "cancelled"
  }
  await booking.save()
  await releaseSeats(booking.trip, booking.seatNumbers, ["locked"])
}

export async function createBooking(userId: string, input: CreateBookingInput): Promise<BookingDocument> {
  const trip = await Trip.findById(input.tripId)

  if (!trip) {
    throw new AppError(404, "Trip not found")
  }
  if (!trip.isActive || trip.status === "cancelled") {
    throw new AppError(409, "This trip is not open for booking")
  }
  if (trip.departureAt.getTime() <= Date.now()) {
    throw new AppError(409, "This trip has already departed")
  }

  const seatsByNumber = new Map(trip.seats.map((seat) => [seat.seatNumber, seat]))

  const chosenSeats = input.seatNumbers.map((seatNumber) => {
    const seat = seatsByNumber.get(seatNumber)
    if (!seat) {
      throw new AppError(404, `Seat ${seatNumber} does not exist on this trip`)
    }
    return seat
  })

  const taken = chosenSeats.filter((seat) => seat.status !== "available").map((seat) => seat.seatNumber)

  if (taken.length > 0) {
    throw new AppError(409, "Some of the selected seats are no longer available", { seats: taken })
  }

  const expiresAt = new Date(Date.now() + env.SEAT_LOCK_MINUTES * 60_000)

  // Lock every requested seat atomically, but only if all of them are still free.
  const lock = await Trip.updateOne(
    {
      _id: trip._id,
      isActive: true,
      seats: {
        $not: { $elemMatch: { seatNumber: { $in: input.seatNumbers }, status: { $ne: "available" } } },
      },
    },
    {
      $set: {
        "seats.$[seat].status": "locked",
        "seats.$[seat].lockedUntil": expiresAt,
      },
    },
    { arrayFilters: [{ "seat.seatNumber": { $in: input.seatNumbers } }] },
  )

  if (lock.modifiedCount === 0) {
    throw new AppError(409, "Those seats were just taken. Please pick different seats.")
  }

  const passengerSeats = input.passengers.map((passenger, index) => {
    if (!passenger.seatNumber) {
      return chosenSeats[index]
    }

    const seat = chosenSeats.find((candidate) => candidate.seatNumber === passenger.seatNumber)

    if (!seat) {
      throw new AppError(
        400,
        `Passenger ${index + 1} references seat ${passenger.seatNumber}, which is not in seatNumbers`,
      )
    }

    return seat
  })

  if (new Set(passengerSeats.map((seat) => seat.seatNumber)).size !== passengerSeats.length) {
    throw new AppError(400, "Each passenger must be assigned a different seat")
  }

  const passengers = input.passengers.map((passenger, index) => {
    const seat = passengerSeats[index]
    return {
      name: passenger.name,
      age: passenger.age,
      gender: passenger.gender,
      seatNumber: seat.seatNumber,
      coach: seat.coach,
      class: seat.class,
      fare: seat.fare,
    }
  })

  const totalFare = passengers.reduce((sum, passenger) => sum + passenger.fare, 0)

  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await Booking.create({
          pnr: generatePNR(),
          user: userId,
          trip: trip._id,
          passengers,
          seatNumbers: input.seatNumbers,
          totalFare,
          status: "pending",
          contactPhone: input.contactPhone,
          expiresAt,
        })
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error
      }
    }

    throw new AppError(500, "Could not generate a unique PNR. Please try again.")
  } catch (error) {
    await releaseSeats(trip._id, input.seatNumbers, ["locked"])
    throw error
  }
}

async function finalizeBookingPayment(booking: BookingDocument, payment: IPayment): Promise<BookingDocument> {
  // Move seats from "locked" to "booked" only if all of them are still locked
  // for this booking (the sweeper may have released them in the meantime).
  const seatsUpdated = await Trip.updateOne(
    {
      _id: booking.trip,
      seats: {
        $not: { $elemMatch: { seatNumber: { $in: booking.seatNumbers }, status: { $ne: "locked" } } },
      },
    },
    {
      $set: {
        "seats.$[seat].status": "booked",
        "seats.$[seat].booking": booking._id,
      },
      $unset: { "seats.$[seat].lockedUntil": "" },
    },
    { arrayFilters: [{ "seat.seatNumber": { $in: booking.seatNumbers } }] },
  )

  if (seatsUpdated.matchedCount === 0) {
    // A concurrent gateway callback (the browser return and the IPN usually
    // arrive within milliseconds of each other) may have already booked these
    // seats for this very booking. That is success, not an expired lock.
    const trip = await Trip.findById(booking.trip).select("seats")
    const seats = trip?.seats.filter((seat) => booking.seatNumbers.includes(seat.seatNumber)) ?? []
    const alreadyBooked =
      seats.length === booking.seatNumbers.length &&
      seats.every(
        (seat) => seat.status === "booked" && seat.booking?.toString() === booking._id.toString(),
      )

    if (!alreadyBooked) {
      await expireBooking(booking)
      throw new AppError(410, "The seat lock expired. Please book again.")
    }
  }

  booking.status = "confirmed"
  booking.payment = payment
  booking.expiresAt = undefined

  await booking.save()
  return booking
}

/**
 * Confirms a pending booking after an external gateway (SSLCommerz) approves
 * the payment. Idempotent: replaying the gateway callback returns the booking
 * that is already confirmed.
 */
export async function confirmBookingPayment(
  bookingId: string,
  payment: IPayment,
  expectedAmount?: number,
): Promise<BookingDocument> {
  const booking = await Booking.findById(bookingId)

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (booking.status === "confirmed") {
    return booking
  }

  if (booking.status !== "pending") {
    throw new AppError(409, `This booking is ${booking.status}`)
  }

  if (expectedAmount !== undefined && Math.abs(booking.totalFare - expectedAmount) > 0.01) {
    throw new AppError(400, "The paid amount does not match the booking fare")
  }

  if (booking.expiresAt && booking.expiresAt.getTime() <= Date.now()) {
    await expireBooking(booking)
    throw new AppError(410, "The seat lock expired before the payment was confirmed")
  }

  return finalizeBookingPayment(booking, payment)
}

export async function payBooking(
  bookingId: string,
  userId: string,
  isAdmin: boolean,
  input: PayBookingInput,
): Promise<BookingDocument> {
  const booking = await Booking.findById(bookingId)

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only pay for your own bookings")
  }

  if (booking.status === "confirmed") {
    throw new AppError(409, "This booking is already paid")
  }

  if (booking.status !== "pending") {
    throw new AppError(409, `This booking is ${booking.status}`)
  }

  if (booking.expiresAt && booking.expiresAt.getTime() <= Date.now()) {
    await expireBooking(booking)
    throw new AppError(410, "The seat lock expired. Please book again.")
  }

  const methodPrefixes: Record<string, string> = {
    upi: "UPI",
    card: "CARD",
    netbanking: "NETBANK",
    wallet: "WALLET",
    cash: "CASH",
  }

  return finalizeBookingPayment(booking, {
    method: input.method,
    provider: "demo",
    status: "paid",
    transactionId: input.transactionId ?? `${methodPrefixes[input.method] ?? "PAY"}-${booking.pnr}`,
    amount: booking.totalFare,
    paidAt: new Date(),
  })
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  isAdmin: boolean,
  reason?: string,
): Promise<BookingDocument> {
  const booking = await Booking.findById(bookingId)

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only cancel your own bookings")
  }

  if (booking.status === "cancelled") {
    throw new AppError(409, "This booking is already cancelled")
  }

  if (booking.status === "expired") {
    throw new AppError(409, "This booking has already expired")
  }

  const wasConfirmed = booking.status === "confirmed"

  await releaseSeats(booking.trip, booking.seatNumbers, wasConfirmed ? ["booked"] : ["locked"])

  booking.status = "cancelled"
  booking.cancelledAt = new Date()
  booking.cancellationReason = reason ?? (isAdmin ? "Cancelled by operator" : "Cancelled by passenger")

  if (wasConfirmed) {
    booking.payment.status = "refunded"
    booking.payment.refundedAt = new Date()
  }

  await booking.save()
  return booking
}

export async function listMyBookings(
  userId: string,
  input: ListBookingsInput,
): Promise<{ items: BookingDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = { user: userId }

  if (input.status) {
    filter.status = input.status
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Booking.find(filter).populate(tripPopulate()).sort({ createdAt: -1 }).skip(skip).limit(input.limit),
    Booking.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function listAllBookings(
  input: ListBookingsInput,
): Promise<{ items: BookingDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = {}

  if (input.status) {
    filter.status = input.status
  }

  if (input.pnr) {
    filter.pnr = input.pnr
  }

  if (input.tripId) {
    filter.trip = input.tripId
  } else if (input.trainId) {
    const trips = await Trip.find({ train: input.trainId }).select("_id")
    filter.trip = { $in: trips.map((trip) => trip._id) }
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate("user", "name email phone")
      .populate(tripPopulate())
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(input.limit),
    Booking.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function getBookingById(
  bookingId: string,
  userId: string,
  isAdmin: boolean,
): Promise<BookingDocument> {
  const booking = await Booking.findById(bookingId).populate(tripPopulate())

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only view your own bookings")
  }

  if (booking.status === "pending" && booking.expiresAt && booking.expiresAt.getTime() <= Date.now()) {
    await expireBooking(booking)
  }

  return booking
}

export async function getBookingByPNR(
  pnr: string,
  userId: string,
  isAdmin: boolean,
): Promise<BookingDocument> {
  const booking = await Booking.findOne({ pnr: pnr.toUpperCase() }).populate(tripPopulate())

  if (!booking) {
    throw new AppError(404, "No booking found with this PNR")
  }

  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only view your own bookings")
  }

  if (booking.status === "pending" && booking.expiresAt && booking.expiresAt.getTime() <= Date.now()) {
    await expireBooking(booking)
  }

  return booking
}
