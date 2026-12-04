import type { Request, Response } from "express"

import { asyncHandler } from "../../utils/asyncHandler"
import { sendSuccess } from "../../utils/apiResponse"
import * as authService from "./auth.service"
import type { LoginInput, RegisterInput } from "./auth.schema"

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body as RegisterInput)
  return sendSuccess(res, result, 201)
})

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body as LoginInput)
  return sendSuccess(res, result)
})

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getMe(req.user!.id)
  return sendSuccess(res, user)
})
