import type { ErrorRequestHandler } from "express"
import mongoose from "mongoose"
import { ZodError } from "zod"

import { env } from "../config/env.js"
import { AppError } from "../utils/AppError.js"

interface MongoDuplicateKeyError extends Error {
  code?: number
  keyValue?: Record<string, unknown>
}

function isDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return typeof error === "object" && error !== null && (error as MongoDuplicateKeyError).code === 11000
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    })
    return
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      success: false,
      message: "Validation failed",
      details: error.flatten(),
    })
    return
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(422).json({
      success: false,
      message: "Validation failed",
      details: Object.values(error.errors).map((issue) => ({
        path: issue.path,
        message: issue.message,
      })),
    })
    return
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      message: `Invalid value for "${error.path}"`,
    })
    return
  }

  if (isDuplicateKeyError(error)) {
    const fields = error.keyValue ? Object.keys(error.keyValue).join(", ") : "field"
    res.status(409).json({
      success: false,
      message: `A record with this ${fields} already exists`,
      details: error.keyValue,
    })
    return
  }

  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ success: false, message: "Malformed JSON body" })
    return
  }

  if (error.name === "JsonWebTokenError") {
    res.status(401).json({ success: false, message: "Invalid authentication token" })
    return
  }

  if (error.name === "TokenExpiredError") {
    res.status(401).json({ success: false, message: "Authentication token has expired" })
    return
  }

  // eslint-disable-next-line no-console
  console.error("Unhandled error:", error)

  res.status(500).json({
    success: false,
    message: env.isProd ? "Internal server error" : error.message || "Internal server error",
  })
}
