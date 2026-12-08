"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

import { api, ApiError } from "./api"
import { clearAuth, readAuth, writeAuth, type StoredAuth } from "./storage"
import type { AuthResult, User } from "./types"

interface AuthContextValue {
  user: User | null
  token: string | null
  ready: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: { name: string; email: string; password: string; phone?: string }) => Promise<User>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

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
    setAuth(stored)
    setReady(true)

    if (!stored?.token) return

    api<User>("/auth/me", { token: stored.token })
      .then((response) => {
        const next = { token: stored.token, user: response.data }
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

  const register = useCallback(
    async (input: { name: string; email: string; password: string; phone?: string }) => {
      const response = await api<AuthResult>("/auth/register", { method: "POST", body: input })
      persist({ token: response.data.token, user: response.data.user })
      return response.data.user
    },
    [persist],
  )

  const logout = useCallback(() => persist(null), [persist])

  const refreshUser = useCallback(async () => {
    const stored = readAuth()
    if (!stored?.token) return

    const response = await api<User>("/auth/me", { token: stored.token })
    const next = { token: stored.token, user: response.data }
    setAuth(next)
    writeAuth(next)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user: auth?.user ?? null, token: auth?.token ?? null, ready, login, register, logout, refreshUser }),
    [auth, ready, login, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return context
}
