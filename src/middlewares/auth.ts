import type { NextFunction, Request, RequestHandler, Response } from "express"

import { User, type Role } from "../models/user.model"
import { AppError } from "../utils/AppError"
import { asyncHandler } from "../utils/asyncHandler"
import { verifyToken } from "../utils/jwt"

/**
 * Verifies the Bearer token and attaches the current user to the request.
 */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization

  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required. Send an Authorization: Bearer <token> header.")
  }

  const token = header.slice("Bearer ".length).trim()
  const payload = verifyToken(token)

  const user = await User.findById(payload.sub).select("_id email role isActive")

  if (!user || !user.isActive) {
    throw new AppError(401, "Account not found or deactivated")
  }

  req.user = { id: user.id, email: user.email, role: user.role }
  next()
})

/**
 * Restricts a route to the given roles. Must be used after `authenticate`.
 */
export const authorize = (...roles: Role[]): RequestHandler => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required"))
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, "You do not have permission to perform this action"))
    }

    next()
  }
}
