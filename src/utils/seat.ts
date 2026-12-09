import type { SeatClass } from "../models/train.model.js"
import type { TripSeat } from "../models/trip.model.js"

export interface CoachSpec {
  code: string
  class: SeatClass
  seats: number
}

export type FareTable = Record<SeatClass, number>

/**
 * Expands a train's coach configuration into concrete, bookable seats.
 * Seat numbers look like "A1-01", "B2-24" and are unique inside a trip.
 */
export function buildTripSeats(coaches: CoachSpec[], fares: FareTable): TripSeat[] {
  return coaches.flatMap((coach) =>
    Array.from({ length: coach.seats }, (_, index) => ({
      coach: coach.code.toUpperCase(),
      seatNumber: `${coach.code.toUpperCase()}-${String(index + 1).padStart(2, "0")}`,
      class: coach.class,
      fare: fares[coach.class],
      status: "available" as const,
    })),
  )
}

export function countAvailableSeats(seats: Array<{ status: string }>): number {
  return seats.reduce((total, seat) => (seat.status === "available" ? total + 1 : total), 0)
}
