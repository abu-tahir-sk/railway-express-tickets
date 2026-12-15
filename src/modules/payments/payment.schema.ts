import { z } from "zod"

import { PAYMENT_METHODS, PAYMENT_PROVIDERS, PAYMENT_STATUSES } from "../../models/booking.model.js"

export const initPaymentSchema = z.object({
  bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid booking id"),
})

export const localActionSchema = z.object({
  tran_id: z.string().trim().min(1, "Transaction id is required").max(40),
})

export const listPaymentsSchema = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  provider: z.enum(PAYMENT_PROVIDERS).optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
})

export type InitPaymentInput = z.infer<typeof initPaymentSchema>
export type LocalActionInput = z.infer<typeof localActionSchema>
export type ListPaymentsInput = z.infer<typeof listPaymentsSchema>
