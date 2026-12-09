import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import * as bookingService from "./booking.service.js"
import type { CancelBookingInput, CreateBookingInput, ListBookingsInput, PayBookingInput } from "./booking.schema.js"

function isAdmin(req: Request): boolean {
  return req.user?.role === "admin"
}

export const create = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.createBooking(req.user!.id, req.body as CreateBookingInput)
  return sendSuccess(res, booking, 201)
})

export const pay = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.payBooking(
    req.params.id,
    req.user!.id,
    isAdmin(req),
    req.body as PayBookingInput,
  )
  return sendSuccess(res, booking)
})

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as CancelBookingInput
  const booking = await bookingService.cancelBooking(req.params.id, req.user!.id, isAdmin(req), reason)
  return sendSuccess(res, booking)
})

export const listMine = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await bookingService.listMyBookings(
    req.user!.id,
    req.query as unknown as ListBookingsInput,
  )
  return sendSuccess(res, items, 200, meta)
})

export const listAll = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await bookingService.listAllBookings(req.query as unknown as ListBookingsInput)
  return sendSuccess(res, items, 200, meta)
})

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.getBookingById(req.params.id, req.user!.id, isAdmin(req))
  return sendSuccess(res, booking)
})

export const getByPNR = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.getBookingByPNR(req.params.pnr, req.user!.id, isAdmin(req))
  return sendSuccess(res, booking)
})
