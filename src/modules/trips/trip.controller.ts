import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import * as tripService from "./trip.service.js"
import type { CreateTripInput, ListTripsInput, UpdateTripInput } from "./trip.schema.js"

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await tripService.listTrips(req.query as unknown as ListTripsInput)
  return sendSuccess(res, items, 200, meta)
})

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const trip = await tripService.getTripById(req.params.id)
  return sendSuccess(res, trip)
})

export const create = asyncHandler(async (req: Request, res: Response) => {
  const trip = await tripService.createTrip(req.body as CreateTripInput)
  return sendSuccess(res, trip, 201)
})

export const update = asyncHandler(async (req: Request, res: Response) => {
  const trip = await tripService.updateTrip(req.params.id, req.body as UpdateTripInput)
  return sendSuccess(res, trip)
})

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await tripService.cancelTrip(req.params.id)
  return sendSuccess(res, { message: "Trip cancelled" })
})
