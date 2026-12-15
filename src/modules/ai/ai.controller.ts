import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import type { AiChatInput, AiSmartSearchInput } from "./ai.schema.js"
import * as aiService from "./ai.service.js"

export const chat = asyncHandler(async (req: Request, res: Response) => {
  const { message, previousInteractionId } = req.body as AiChatInput
  const data = await aiService.chatWithAssistant(message, req.user?.id, previousInteractionId)
  return sendSuccess(res, data)
})

export const smartSearch = asyncHandler(async (req: Request, res: Response) => {
  const { query } = req.body as AiSmartSearchInput
  const data = await aiService.smartSearchTrips(query)
  return sendSuccess(res, data.trips, 200, data.meta)
})

export const insights = asyncHandler(async (_req: Request, res: Response) => {
  const data = await aiService.getAdminAiInsights()
  return sendSuccess(res, data)
})
