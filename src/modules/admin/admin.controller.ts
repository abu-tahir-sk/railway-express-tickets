import type { Request, Response } from "express"

import { sendSuccess } from "../../utils/apiResponse"
import { asyncHandler } from "../../utils/asyncHandler"
import * as adminService from "./admin.service"

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.getDashboardStats()
  return sendSuccess(res, data)
})

export const users = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
  const role = typeof req.query.role === "string" ? req.query.role : undefined

  const { items, meta } = await adminService.listUsers(page, limit, role)
  return sendSuccess(res, items, 200, meta)
})
