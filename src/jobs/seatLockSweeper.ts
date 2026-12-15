import { Booking } from "../models/booking.model.js"
import { Trip } from "../models/trip.model.js"

/**
 * Releases seats whose payment window has passed and expires the matching
 * pending bookings. Runs on an interval while the server is up.
 */
async function sweepExpiredLocks(): Promise<void> {
  const now = new Date()

  const tripsWithExpiredLocks = await Trip.find({ "seats.lockedUntil": { $lt: now } })
    .select("_id")
    .lean()

  for (const trip of tripsWithExpiredLocks) {
    await Trip.updateOne(
      { _id: trip._id },
      {
        $set: { "seats.$[seat].status": "available" },
        $unset: { "seats.$[seat].lockedUntil": "" },
      },
      {
        arrayFilters: [{ "seat.status": "locked", "seat.lockedUntil": { $lt: now } }],
      },
    )
  }

  await Promise.all([
    Booking.updateMany(
      { status: "pending", expiresAt: { $lt: now }, "payment.status": "initiated" },
      {
        $set: {
          status: "expired",
          "payment.status": "cancelled",
          cancellationReason: "Payment window expired",
        },
      },
    ),
    Booking.updateMany(
      { status: "pending", expiresAt: { $lt: now } },
      {
        $set: {
          status: "expired",
          cancellationReason: "Payment window expired",
        },
      },
    ),
  ])
}

export function startSeatLockSweeper(intervalMs = 60_000): () => void {
  const run = () => {
    sweepExpiredLocks().catch((error) => {
      // eslint-disable-next-line no-console
      console.error("Seat lock sweeper failed:", error)
    })
  }

  run()
  const timer = setInterval(run, intervalMs)
  timer.unref()

  return () => clearInterval(timer)
}
