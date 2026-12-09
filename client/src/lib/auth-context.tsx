"use client"

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react"

import { ApiError } from "./api"
import { authClient } from "./auth-client"
import type { Role, User } from "./types"

interface SessionUser {
  id: string
  name: string
  email: string
  phone?: string | null
  image?: string | null
  role?: string | null
  createdAt?: string | Date | null
}

function toUser(input: SessionUser): User {
  const createdAt =
    typeof input.createdAt === "string" ? input.createdAt : input.createdAt ? input.createdAt.toISOString() : ""

  return {
    id: input.id,
    name: input.name,
    email: input.email,
    phone: input.phone ?? undefined,
    image: input.image ?? undefined,
    role: (input.role as Role | undefined) ?? "passenger",
    createdAt,
  }
}

interface AuthContextValue {
  user: User | null
  ready: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: { name: string; email: string; password: string; phone?: string }) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, refetch } = authClient.useSession()
  const user = data?.user ? toUser(data.user as unknown as SessionUser) : null

  const login = useCallback(
    async (email: string, password: string) => {
      const { data: result, error } = await authClient.signIn.email({ email, password })

      if (error || !result) {
        throw new ApiError(error?.status ?? 400, error?.message ?? "Could not sign in. Please try again.")
      }

      await refetch()
      return toUser(result.user as unknown as SessionUser)
    },
    [refetch],
  )

  const register = useCallback(
    async (input: { name: string; email: string; password: string; phone?: string }) => {
      const payload = {
        name: input.name,
        email: input.email,
        password: input.password,
        phone: input.phone,
      } as unknown as Parameters<typeof authClient.signUp.email>[0]

      const { data: result, error } = await authClient.signUp.email(payload)

      if (error || !result) {
        throw new ApiError(error?.status ?? 400, error?.message ?? "Could not create your account. Please try again.")
      }

      await refetch()
      return toUser(result.user as unknown as SessionUser)
    },
    [refetch],
  )

  const logout = useCallback(async () => {
    await authClient.signOut()
    await refetch()
  }, [refetch])

  const refreshUser = useCallback(async () => {
    await refetch()
  }, [refetch])

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready: !isPending, login, register, logout, refreshUser }),
    [user, isPending, login, register, logout, refreshUser],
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
