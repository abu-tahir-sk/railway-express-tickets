import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { betterAuth } from "better-auth"
import bcrypt from "bcryptjs"
import { MongoClient } from "mongodb"

import { env } from "../config/env.js"

/**
 * Better Auth talks to MongoDB through its own driver client (the official
 * adapter needs a native `Db`, not a Mongoose connection). The connection is
 * opened lazily on the first auth request.
 */
export const authMongoClient = new MongoClient(env.MONGODB_URI)

export const auth = betterAuth({
  appName: "Railway Express",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.corsOrigins,

  database: mongodbAdapter(authMongoClient.db(), {
    client: authMongoClient,
    // Better Auth's default model names are singular (user, session, ...).
    // The existing Mongoose collections are plural, so reuse them in place.
    usePlural: true,
    // The bundled local MongoDB (mongodb-memory-server) runs standalone,
    // where multi-document transactions are unavailable.
    transaction: false,
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 72,
    // Reuse bcrypt so password hashes written by the previous auth system
    // (and by the Mongoose User model) keep working.
    password: {
      hash: (password) => bcrypt.hash(password, 10),
      verify: ({ hash, password }) => bcrypt.compare(password, hash),
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "passenger",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },

  advanced: {
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.isProd,
      path: "/",
    },
  },
})
