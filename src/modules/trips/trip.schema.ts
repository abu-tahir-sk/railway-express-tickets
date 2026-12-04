import { z } from "zod"

import { SEAT_CLASSES } from "../../models/train.model"
import { TRIP_STATUSES } from "../../models/trip.model"

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id")

export const listTripsSchema = z.object({
  from: z.string().trim().min(1).optional(),
  to: z.string().trim().min(1).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .optional(),
  class: z.enum(SEAT_CLASSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

const faresSchema = z.object({
  ac: z.coerce.number().min(0),
  non_ac: z.coerce.number().min(0),
  sleeper: z.coerce.number().min(0),
})

const baseTripSchema = z.object({
  trainId: objectId,
  from: objectId,
  to: objectId,
  departureAt: z.coerce.date({ invalid_type_error: "Invalid departure date" }),
  arrivalAt: z.coerce.date({ invalid_type_error: "Invalid arrival date" }),
  fares: faresSchema,
  status: z.enum(TRIP_STATUSES).optional(),
  isActive: z.boolean().optional(),
})

export const createTripSchema = baseTripSchema
  .refine((data) => data.arrivalAt > data.departureAt, {
    message: "Arrival time must be after departure time",
    path: ["arrivalAt"],
  })
  .refine((data) => data.from !== data.to, {
    message: "Origin and destination stations must be different",
    path: ["to"],
  })

export const updateTripSchema = z.object({
  departureAt: z.coerce.date({ invalid_type_error: "Invalid departure date" }).optional(),
  arrivalAt: z.coerce.date({ invalid_type_error: "Invalid arrival date" }).optional(),
  fares: faresSchema.partial().optional(),
  status: z.enum(TRIP_STATUSES).optional(),
  isActive: z.boolean().optional(),
})

export type ListTripsInput = z.infer<typeof listTripsSchema>
export type CreateTripInput = z.infer<typeof createTripSchema>
export type UpdateTripInput = z.infer<typeof updateTripSchema>
