import fs from "node:fs"
import path from "node:path"

import { MongoMemoryServer } from "mongodb-memory-server"

/**
 * Starts a persistent, zero-install MongoDB instance on the same port used by
 * .env (27017), backed by .mongo-data/ in the project folder.
 *
 * Use this when MongoDB is not installed as a Windows service:
 *   npm run db
 *
 * Then run `npm run seed` and `npm run dev` as usual.
 */
async function main(): Promise<void> {
  const dbPath = path.resolve(process.cwd(), ".mongo-data")
  fs.mkdirSync(dbPath, { recursive: true })

  const mongod = await MongoMemoryServer.create({
    instance: {
      port: 27017,
      dbName: "railway_express",
      dbPath,
      storageEngine: "wiredTiger",
      // Windows can take a while to start mongod against existing data.
      launchTimeout: 60_000,
    },
  })

  const uri = mongod.getUri("railway_express")

  // eslint-disable-next-line no-console
  console.log(`Local MongoDB running at ${uri}`)
  // eslint-disable-next-line no-console
  console.log(`Data directory: ${dbPath}`)
  // eslint-disable-next-line no-console
  console.log("Keep this terminal open. Run `npm run seed` then `npm run dev` in another terminal.")

  const stop = async () => {
    await mongod.stop({ doCleanup: false, force: false })
    process.exit(0)
  }

  process.on("SIGINT", () => void stop())
  process.on("SIGTERM", () => void stop())
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Could not start the local MongoDB instance:", error)
  process.exit(1)
})
