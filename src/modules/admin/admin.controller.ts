import type { Request, Response } from "express"
import { isValidObjectId } from "mongoose"

import { AppError } from "../../utils/AppError.js"
import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import * as adminService from "./admin.service.js"
import type { ListUsersInput, UpdateUserRoleInput } from "./admin.schema.js"

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.getDashboardStats()
  return sendSuccess(res, data)
})

export const users = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, role } = req.query as unknown as ListUsersInput

  const { items, meta } = await adminService.listUsers(page, limit, role)
  return sendSuccess(res, items, 200, meta)
})

export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params
  const { role } = req.body as UpdateUserRoleInput

  if (!isValidObjectId(id)) {
    throw new AppError(404, "User not found")
  }

  const user = await adminService.updateUserRole(id, role)

  if (!user) {
    throw new AppError(404, "User not found")
  }

  return sendSuccess(res, user)
})
