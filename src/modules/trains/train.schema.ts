import { z } from "zod"

import { SEAT_CLASSES, TRAIN_TYPES } from "../../models/train.model.js"

const coachSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(1)
    .max(4)
    .regex(/^[A-Z0-9]+$/, "Coach code may contain letters and numbers only"),
  class: z.enum(SEAT_CLASSES),
  seats: z.coerce.number().int().min(1).max(120),
})

const baseTrainSchema = z.object({
  name: z.string().trim().min(2).max(80),
  number: z.string().trim().toUpperCase().min(1).max(10),
  type: z.enum(TRAIN_TYPES),
  operator: z.string().trim().max(80).optional(),
  coaches: z
    .array(coachSchema)
    .min(1, "A train needs at least one coach")
    .max(20)
    .refine(
      (coaches) => new Set(coaches.map((coach) => coach.code)).size === coaches.length,
      "Coach codes must be unique",
    ),
  isActive: z.boolean().optional(),
})

export const createTrainSchema = baseTrainSchema
export const updateTrainSchema = baseTrainSchema.partial()

export const listTrainsSchema = z.object({
  search: z.string().trim().min(1).max(60).optional(),
  type: z.enum(TRAIN_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type CreateTrainInput = z.infer<typeof createTrainSchema>
export type UpdateTrainInput = z.infer<typeof updateTrainSchema>
export type ListTrainsInput = z.infer<typeof listTrainsSchema>
