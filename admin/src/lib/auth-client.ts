import { createAuthClient } from "better-auth/react"

export const AUTH_BASE_URL = (process.env.NEXT_PUBLIC_AUTH_URL ?? "http://localhost:5000/api/auth").replace(/\/+$/, "")

export const authClient = createAuthClient({
  baseURL: AUTH_BASE_URL,
  fetchOptions: {
    credentials: "include",
  },
})
