import { z } from "zod"

export const initPaymentSchema = z.object({
  bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid booking id"),
})

export type InitPaymentInput = z.infer<typeof initPaymentSchema>
