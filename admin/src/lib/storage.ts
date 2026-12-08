import type { AuthUser } from "./types"

const AUTH_KEY = "ret.admin.auth.v1"

export interface StoredAuth {
  token: string
  user: AuthUser
}

export function readAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null

  try {
    const raw = window.localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredAuth
    if (!parsed?.token || !parsed?.user) return null
    return parsed
  } catch {
    return null
  }
}

export function writeAuth(auth: StoredAuth): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(AUTH_KEY, JSON.stringify(auth))
}

export function clearAuth(): void {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(AUTH_KEY)
}
