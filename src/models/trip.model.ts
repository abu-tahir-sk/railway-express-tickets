import { model, Schema, type HydratedDocument, type Model, type Types } from "mongoose"

import { SEAT_CLASSES, type SeatClass } from "./train.model.js"

export const SEAT_STATUSES = ["available", "locked", "booked"] as const
export type SeatStatus = (typeof SEAT_STATUSES)[number]

export const TRIP_STATUSES = ["scheduled", "departed", "completed", "cancelled"] as const
export type TripStatus = (typeof TRIP_STATUSES)[number]

export interface TripSeat {
  coach: string
  seatNumber: string
  class: SeatClass
  fare: number
  status: SeatStatus
  lockedUntil?: Date
  booking?: Types.ObjectId
}

export interface ITrip {
  train: Types.ObjectId
  from: Types.ObjectId
  to: Types.ObjectId
  departureAt: Date
  arrivalAt: Date
  fares: Record<SeatClass, number>
  seats: TripSeat[]
  status: TripStatus
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

type TripModel = Model<ITrip>

export type TripDocument = HydratedDocument<ITrip>

const seatSchema = new Schema<TripSeat>(
  {
    coach: { type: String, required: true },
    seatNumber: { type: String, required: true },
    class: { type: String, required: true, enum: SEAT_CLASSES },
    fare: { type: Number, required: true, min: 0 },
    status: { type: String, required: true, enum: SEAT_STATUSES, default: "available" },
    lockedUntil: { type: Date },
    booking: { type: Schema.Types.ObjectId, ref: "Booking" },
  },
  { _id: false },
)

const faresSchema = new Schema<Record<SeatClass, number>>(
  {
    ac: { type: Number, required: true, min: 0 },
    non_ac: { type: Number, required: true, min: 0 },
    sleeper: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const tripSchema = new Schema<ITrip, TripModel>(
  {
    train: { type: Schema.Types.ObjectId, ref: "Train", required: true },
    from: { type: Schema.Types.ObjectId, ref: "Station", required: true },
    to: { type: Schema.Types.ObjectId, ref: "Station", required: true },
    departureAt: { type: Date, required: true },
    arrivalAt: { type: Date, required: true },
    fares: { type: faresSchema, required: true },
    seats: { type: [seatSchema], default: [] },
    status: { type: String, enum: TRIP_STATUSES, default: "scheduled" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

tripSchema.pre("validate", function () {
  if (this.departureAt && this.arrivalAt && this.arrivalAt <= this.departureAt) {
    this.invalidate("arrivalAt", "Arrival time must be after departure time")
  }
})

tripSchema.index({ from: 1, to: 1, departureAt: 1 })
tripSchema.index({ train: 1, departureAt: 1 })
tripSchema.index({ "seats.lockedUntil": 1 })

export const Trip = model<ITrip, TripModel>("Trip", tripSchema)
