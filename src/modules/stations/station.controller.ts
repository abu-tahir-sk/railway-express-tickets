import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import * as stationService from "./station.service.js"
import type { CreateStationInput, ListStationsInput, UpdateStationInput } from "./station.schema.js"

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await stationService.listStations(req.query as unknown as ListStationsInput)
  return sendSuccess(res, items, 200, meta)
})

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const station = await stationService.getStation(req.params.id)
  return sendSuccess(res, station)
})

export const create = asyncHandler(async (req: Request, res: Response) => {
  const station = await stationService.createStation(req.body as CreateStationInput)
  return sendSuccess(res, station, 201)
})

export const update = asyncHandler(async (req: Request, res: Response) => {
  const station = await stationService.updateStation(req.params.id, req.body as UpdateStationInput)
  return sendSuccess(res, station)
})

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await stationService.deleteStation(req.params.id)
  return sendSuccess(res, { message: "Station deactivated" })
})
