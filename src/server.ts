import { createServer } from "node:http"

import { app } from "./app.js"
import { connectDB, disconnectDB } from "./config/db.js"
import { env } from "./config/env.js"
import { startSeatLockSweeper } from "./jobs/seatLockSweeper.js"
import { authMongoClient } from "./lib/auth.js"
import { syncLegacyCredentials } from "./lib/legacy-credentials.js"

async function bootstrap(): Promise<void> {
  await connectDB()

  const migrated = await syncLegacyCredentials()
  if (migrated > 0) {
    // eslint-disable-next-line no-console
    console.log(`Better Auth: linked ${migrated} legacy credential account(s)`)
  }

  const server = createServer(app)
  const stopSweeper = startSeatLockSweeper()

  server.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Railway Express Tickets API running on http://localhost:${env.PORT} (${env.NODE_ENV})`)
    // eslint-disable-next-line no-console
    console.log(`Health check: http://localhost:${env.PORT}/health`)
  })

  const shutdown = (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`\n${signal} received. Shutting down gracefully...`)
    stopSweeper()

    server.close(() => {
      void Promise.allSettled([disconnectDB(), authMongoClient.close()]).finally(() => process.exit(0))
    })

    setTimeout(() => process.exit(1), 10_000).unref()
  }

  process.on("SIGINT", () => shutdown("SIGINT"))
  process.on("SIGTERM", () => shutdown("SIGTERM"))
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start the server:", error)
  process.exit(1)
})
