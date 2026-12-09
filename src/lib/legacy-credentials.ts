import { Types } from "mongoose"

import { User } from "../models/user.model.js"
import { authMongoClient } from "./auth.js"

const CREDENTIAL = "credential"

/**
 * Better Auth keeps passwords on a separate `accounts` document. Accounts
 * created by the old JWT flow (and by the Mongoose seed) only have a bcrypt
 * hash on the user document, so mirror those hashes into credential accounts.
 *
 * Only inserts missing accounts: passwords changed later through Better Auth
 * live on the account document and must never be overwritten from the (now
 * stale) legacy field.
 */
export async function syncLegacyCredentials(): Promise<number> {
  const users = await User.find({ password: { $exists: true, $ne: null } }).select("+password")

  if (users.length === 0) return 0

  const accounts = authMongoClient.db().collection("accounts")
  let created = 0

  for (const user of users) {
    const result = await accounts.updateOne(
      { accountId: user.id, providerId: CREDENTIAL },
      {
        $setOnInsert: {
          _id: new Types.ObjectId(),
          userId: user._id,
          accountId: user.id,
          providerId: CREDENTIAL,
          password: user.password,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    )

    if (result.upsertedCount > 0) created++
  }

  await User.updateMany({ emailVerified: { $exists: false } }, { $set: { emailVerified: false } })

  return created
}
