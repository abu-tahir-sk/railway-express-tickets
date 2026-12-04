import jwt, { type SignOptions } from "jsonwebtoken"

import { env } from "../config/env"
import type { Role } from "../models/user.model"

export interface TokenPayload {
  sub: string
  email: string
  role: Role
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  })
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET)

  if (typeof decoded === "string" || !decoded.sub) {
    throw new jwt.JsonWebTokenError("Malformed token payload")
  }

  return {
    sub: String(decoded.sub),
    email: String((decoded as jwt.JwtPayload).email ?? ""),
    role: (decoded as jwt.JwtPayload).role as Role,
  }
}
