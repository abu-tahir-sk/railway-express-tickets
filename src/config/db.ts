import mongoose from "mongoose"

import { env } from "./env.js"

export async function connectDB(uri: string = env.MONGODB_URI): Promise<void> {
  mongoose.set("strictQuery", true)

  mongoose.connection.on("connected", () => {
    // eslint-disable-next-line no-console
    console.log("MongoDB connected")
  })
  mongoose.connection.on("error", (error) => {
    // eslint-disable-next-line no-console
    console.error("MongoDB connection error:", error)
  })

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(
      `Could not connect to MongoDB at ${uri}.\n` +
        "Make sure the MongoDB service is running (or set MONGODB_URI to a reachable cluster).",
    )
    throw error
  }
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect()
}
