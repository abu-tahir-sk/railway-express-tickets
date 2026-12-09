import type { RequestHandler } from "express"
import type { ZodTypeAny } from "zod"

import { AppError } from "../utils/AppError.js"

type RequestPart = "body" | "query" | "params"

/**
 * Validates and coerces a request part with a Zod schema, replacing the raw
 * value with the parsed result so controllers receive typed, trusted data.
 */
export const validate = (schema: ZodTypeAny, part: RequestPart = "body"): RequestHandler => {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part])

    if (!result.success) {
      return next(new AppError(422, "Validation failed", result.error.flatten()))
    }

    // Express defines `query` (and some other request properties) as getters,
    // so replace the value with defineProperty instead of a plain assignment.
    Object.defineProperty(req, part, {
      value: result.data,
      writable: true,
      configurable: true,
      enumerable: true,
    })

    next()
  }
}
