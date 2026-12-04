import { z } from "zod"

import { BOOKING_STATUSES, GENDERS, PAYMENT_METHODS } from "../../models/booking.model"
import { BD_PHONE_REGEX } from "../auth/auth.schema"

export const createBookingSchema = z
  .object({
    tripId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid trip id"),
    seatNumbers: z.array(z.string().trim().min(1)).min(1, "Pick at least one seat").max(6),
    passengers: z
      .array(
        z.object({
          name: z.string().trim().min(2, "Passenger name is too short").max(60),
          age: z.coerce.number().int().min(1).max(120),
          gender: z.enum(GENDERS),
          seatNumber: z.string().trim().optional(),
        }),
      )
      .min(1)
      .max(6),
    contactPhone: z.string().trim().regex(BD_PHONE_REGEX, "Enter a valid BD phone number").optional(),
  })
  .refine((data) => data.seatNumbers.length === data.passengers.length, {
    message: "Provide exactly one passenger per selected seat",
    path: ["passengers"],
  })
  .refine((data) => new Set(data.seatNumbers).size === data.seatNumbers.length, {
    message: "Seat numbers must be unique",
    path: ["seatNumbers"],
  })

export const payBookingSchema = z.object({
  method: z.enum(PAYMENT_METHODS).default("mock"),
  transactionId: z.string().trim().max(60).optional(),
})

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(200).optional(),
})

export const listBookingsSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  pnr: z.string().trim().toUpperCase().max(12).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

export type CreateBookingInput = z.infer<typeof createBookingSchema>
export type PayBookingInput = z.infer<typeof payBookingSchema>
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>
export type ListBookingsInput = z.infer<typeof listBookingsSchema>
