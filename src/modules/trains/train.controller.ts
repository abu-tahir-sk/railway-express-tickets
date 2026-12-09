import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import * as trainService from "./train.service.js"
import type { CreateTrainInput, ListTrainsInput, UpdateTrainInput } from "./train.schema.js"

/**
 * Operators only see and manage their own trains. Admin keeps full access,
 * and anonymous/passenger visitors are not scoped.
 */
function ownerScope(req: Request): string | undefined {
  return req.user?.role === "operator" ? req.user.id : undefined
}

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await trainService.listTrains(
    req.query as unknown as ListTrainsInput,
    ownerScope(req),
  )
  return sendSuccess(res, items, 200, meta)
})

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const train = await trainService.getTrain(req.params.id, ownerScope(req))
  return sendSuccess(res, train)
})

export const create = asyncHandler(async (req: Request, res: Response) => {
  const train = await trainService.createTrain(req.body as CreateTrainInput, req.user!.id)
  return sendSuccess(res, train, 201)
})

export const update = asyncHandler(async (req: Request, res: Response) => {
  const train = await trainService.updateTrain(
    req.params.id,
    req.body as UpdateTrainInput,
    ownerScope(req),
  )
  return sendSuccess(res, train)
})

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await trainService.deleteTrain(req.params.id, ownerScope(req))
  return sendSuccess(res, { message: "Train deactivated" })
})
