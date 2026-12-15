import "dotenv/config"
import { z } from "zod"

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/railway_express"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters long")
    .default("dev-only-better-auth-secret-change-me-please-32"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:5000/api/auth"),
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:3001,http://localhost:5173"),
  SEAT_LOCK_MINUTES: z.coerce.number().int().positive().default(10),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  API_PUBLIC_URL: z.string().url().default("http://localhost:5000"),
  SSLCOMMERZ_STORE_ID: z.string().default("testbox"),
  SSLCOMMERZ_STORE_PASSWORD: z.string().default("qwerty"),
  SSLCOMMERZ_SANDBOX: z.enum(["true", "false"]).default("true"),
  SSLCOMMERZ_CURRENCY: z.string().trim().toUpperCase().default("INR"),
  ADMIN_NAME: z.string().default("System Admin"),
  ADMIN_EMAIL: z.string().email().default("admin@railway.test"),
  ADMIN_PASSWORD: z.string().min(8).default("Admin@12345"),
  GEMINI_API_KEY: z.string().trim().optional(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n")
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env and fill in the values.`)
  process.exit(1)
}

const raw = parsed.data

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === "production",
  isTest: raw.NODE_ENV === "test",
  sslcommerzSandbox: raw.SSLCOMMERZ_SANDBOX === "true",
  corsOrigins: raw.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
}

export type Env = typeof env
