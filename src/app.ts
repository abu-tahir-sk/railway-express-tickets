import compression from "compression"
import cors from "cors"
import express from "express"
import rateLimit from "express-rate-limit"
import helmet from "helmet"
import mongoose from "mongoose"
import morgan from "morgan"

import { env } from "./config/env"
import { errorHandler } from "./middlewares/error"
import { notFound } from "./middlewares/notFound"
import routes from "./routes"

export const app = express()

app.disable("x-powered-by")
app.set("trust proxy", 1)

app.use(helmet())
app.use(
  cors({
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : true,
    credentials: true,
  }),
)
app.use(express.json({ limit: "1mb" }))
app.use(express.urlencoded({ extended: true }))
app.use(compression())

if (!env.isProd) {
  app.use(morgan("dev"))
}

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please slow down." },
  }),
)

app.get("/health", (_req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      uptime: Math.round(process.uptime()),
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  })
})

app.use("/api/v1", routes)

app.use(notFound)
app.use(errorHandler)
