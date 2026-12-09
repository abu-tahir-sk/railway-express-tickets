import type { NextFunction, Request, RequestHandler, Response } from "express"
import { fromNodeHeaders } from "better-auth/node"

import { auth } from "../lib/auth.js"
import { User, type Role } from "../models/user.model.js"
import { AppError } from "../utils/AppError.js"
import { asyncHandler } from "../utils/asyncHandler.js"

/**
 * Resolves the Better Auth session cookie, then loads the matching Mongoose
 * user so role changes and deactivations take effect immediately.
 */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  })

  if (!session) {
    throw new AppError(401, "Authentication required. Sign in to continue.")
  }

  const user = await User.findById(session.user.id).select("_id email role isActive")

  if (!user || user.isActive === false) {
    throw new AppError(401, "Account not found or deactivated")
  }

  req.user = { id: user.id, email: user.email, role: user.role }
  next()
})

/**
 * Best-effort session resolution for public endpoints. Unlike `authenticate`,
 * a missing or expired session is not an error: the request continues as an
 * anonymous visitor. When a session is present, `req.user` is populated so
 * routes can apply per-user rules (e.g. an operator listing only their trains).
 */
export const optionalAuthenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    })

    if (session) {
      const user = await User.findById(session.user.id).select("_id email role isActive")

      if (user && user.isActive !== false) {
        req.user = { id: user.id, email: user.email, role: user.role }
      }
    }
  } catch {
    // A broken or expired cookie should not block public browsing.
  }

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
