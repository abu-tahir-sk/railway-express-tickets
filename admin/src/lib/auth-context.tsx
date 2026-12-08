"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

import { api, ApiError } from "./api"
import { clearAuth, readAuth, writeAuth, type StoredAuth } from "./storage"
import type { AuthResult, AuthUser } from "./types"

type MeResponse = Omit<AuthUser, "id"> & { _id?: string; id?: string }

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  ready: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function toAuthUser(user: MeResponse): AuthUser {
  return {
    id: user.id ?? user._id ?? "",
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(null)
  const [ready, setReady] = useState(false)

  const persist = useCallback((next: StoredAuth | null) => {
    setAuth(next)
    if (next) writeAuth(next)
    else clearAuth()
  }, [])

  useEffect(() => {
    const stored = readAuth()
    setAuth(stored?.user.role === "admin" ? stored : null)
    setReady(true)

    if (!stored?.token) return

    api<MeResponse>("/auth/me", { token: stored.token })
      .then((response) => {
        if (response.data.role !== "admin") {
          persist(null)
          return
        }
        const next = { token: stored.token, user: toAuthUser(response.data) }
        setAuth(next)
        writeAuth(next)
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          persist(null)
        }
      })
  }, [persist])

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api<AuthResult>("/auth/login", { method: "POST", body: { email, password } })
      persist({ token: response.data.token, user: response.data.user })
      return response.data.user
    },
    [persist],
  )

  const logout = useCallback(() => persist(null), [persist])

  const value = useMemo<AuthContextValue>(
    () => ({ user: auth?.user ?? null, token: auth?.token ?? null, ready, login, logout }),
    [auth, ready, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside AuthProvider")
  return context
}
