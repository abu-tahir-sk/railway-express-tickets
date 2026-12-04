import { z } from "zod"

export const createStationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(8)
    .regex(/^[A-Z0-9]+$/, "Code may contain letters and numbers only"),
  city: z.string().trim().min(2).max(60),
  division: z.string().trim().max(60).optional(),
  isActive: z.boolean().optional(),
})

export const updateStationSchema = createStationSchema.partial()

export const listStationsSchema = z.object({
  search: z.string().trim().min(1).max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type CreateStationInput = z.infer<typeof createStationSchema>
export type UpdateStationInput = z.infer<typeof updateStationSchema>
export type ListStationsInput = z.infer<typeof listStationsSchema>
