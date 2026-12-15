import { model, Schema, type HydratedDocument, type Model, type Types } from "mongoose"

import { SEAT_CLASSES, type SeatClass } from "./train.model.js"

export const BOOKING_STATUSES = ["pending", "confirmed", "cancelled", "expired"] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export const GENDERS = ["male", "female", "other"] as const
export type Gender = (typeof GENDERS)[number]

export const PAYMENT_METHODS = ["upi", "card", "netbanking", "wallet", "cash"] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_PROVIDERS = ["sslcommerz", "demo"] as const
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number]

export const PAYMENT_STATUSES = ["initiated", "paid", "failed", "cancelled", "refunded"] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export interface IPassenger {
  name: string
  age: number
  gender: Gender
  seatNumber: string
  coach: string
  class: SeatClass
  fare: number
}

export interface IPayment {
  method?: PaymentMethod
  provider?: PaymentProvider
  status?: PaymentStatus
  transactionId?: string
  tranId?: string
  sessionKey?: string
  valId?: string
  gatewayPageUrl?: string
  gatewayTransactionId?: string
  gatewayMethod?: string
  amount?: number
  paidAt?: Date
  refundedAt?: Date
}

export interface IBooking {
  pnr: string
  user: Types.ObjectId
  trip: Types.ObjectId
  passengers: IPassenger[]
  seatNumbers: string[]
  totalFare: number
  status: BookingStatus
  payment: IPayment
  contactPhone?: string
  expiresAt?: Date
  cancelledAt?: Date
  cancellationReason?: string
  createdAt: Date
  updatedAt: Date
}

type BookingModel = Model<IBooking>

export type BookingDocument = HydratedDocument<IBooking>

const passengerSchema = new Schema<IPassenger>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    age: { type: Number, required: true, min: 1, max: 120 },
    gender: { type: String, required: true, enum: GENDERS },
    seatNumber: { type: String, required: true },
    coach: { type: String, required: true },
    class: { type: String, required: true, enum: SEAT_CLASSES },
    fare: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const paymentSchema = new Schema<IPayment>(
  {
    method: { type: String, enum: PAYMENT_METHODS },
    provider: { type: String, enum: PAYMENT_PROVIDERS },
    status: { type: String, enum: PAYMENT_STATUSES },
    transactionId: { type: String, trim: true },
    tranId: { type: String, trim: true },
    sessionKey: { type: String, trim: true },
    valId: { type: String, trim: true },
    gatewayPageUrl: { type: String, trim: true },
    gatewayTransactionId: { type: String, trim: true },
    gatewayMethod: { type: String, trim: true },
    amount: { type: Number, min: 0 },
    paidAt: { type: Date },
    refundedAt: { type: Date },
  },
  { _id: false },
)

const bookingSchema = new Schema<IBooking, BookingModel>(
  {
    pnr: { type: String, required: true, unique: true, uppercase: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    trip: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    passengers: {
      type: [passengerSchema],
      required: true,
      validate: {
        validator: (passengers: IPassenger[]) => passengers.length > 0,
        message: "A booking needs at least one passenger",
      },
    },
    seatNumbers: { type: [String], required: true },
    totalFare: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BOOKING_STATUSES, default: "pending" },
    payment: { type: paymentSchema, default: {} },
    contactPhone: { type: String, trim: true },
    expiresAt: { type: Date },
    cancelledAt: { type: Date },
    cancellationReason: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
)

bookingSchema.index({ user: 1, createdAt: -1 })
bookingSchema.index({ status: 1, expiresAt: 1 })
bookingSchema.index({ trip: 1, status: 1 })

export const Booking = model<IBooking, BookingModel>("Booking", bookingSchema)
