import { createServer } from "node:http"

import { app } from "./app"
import { connectDB, disconnectDB } from "./config/db"
import { env } from "./config/env"
import { startSeatLockSweeper } from "./jobs/seatLockSweeper"

async function bootstrap(): Promise<void> {
  await connectDB()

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
      void disconnectDB().finally(() => process.exit(0))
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
