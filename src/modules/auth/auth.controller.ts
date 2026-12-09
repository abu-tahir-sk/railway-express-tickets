import type { Request, Response } from "express"

import { asyncHandler } from "../../utils/asyncHandler.js"
import { sendSuccess } from "../../utils/apiResponse.js"
import * as authService from "./auth.service.js"

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getMe(req.user!.id)
  return sendSuccess(res, user)
})
